-- supabase/migrations/chat_append_message_rpc.sql
-- Chat disimpan sebagai array JSON `conversations.messages`. Klien membaca array, menambah pesan, lalu
-- menulis balik seluruhnya (read-modify-write) — dua pihak yang mengirim bersamaan saling menimpa
-- sehingga pesan HILANG (lost update), dan penghitung unread ikut salah. RPC ini menambah pesan dalam
-- SATU statement atomik dengan row lock, memaksa sender_id = pemanggil, dan menghitung unread di server.
--
-- ROLLBACK: drop function public.append_chat_message(uuid, jsonb, text);

create or replace function public.append_chat_message(
  p_conversation_id uuid,
  p_message jsonb,
  p_last_message text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  c public.conversations%rowtype;
  v_from_trainer boolean;
  v_msg jsonb;
begin
  if v_uid is null then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  if p_message is null or jsonb_typeof(p_message) <> 'object' then
    raise exception 'invalid message';
  end if;

  select * into c from public.conversations where id = p_conversation_id for update;
  if not found then
    raise exception 'conversation not found';
  end if;
  if v_uid <> c.trainer_id and v_uid <> c.customer_id then
    raise exception 'bukan peserta percakapan' using errcode = '42501';
  end if;

  v_from_trainer := (v_uid = c.trainer_id);
  v_msg := jsonb_set(p_message, '{sender_id}', to_jsonb(v_uid::text));

  update public.conversations
  set messages = coalesce(messages, '[]'::jsonb) || jsonb_build_array(v_msg),
      last_message = left(coalesce(p_last_message, ''), 500),
      last_message_at = now(),
      last_sender_id = v_uid,
      unread_for_trainer  = case when v_from_trainer then 0 else coalesce(unread_for_trainer, 0) + 1 end,
      unread_for_customer = case when v_from_trainer then coalesce(unread_for_customer, 0) + 1 else 0 end
  where id = c.id
  returning unread_for_trainer, unread_for_customer, last_sender_id into c.unread_for_trainer, c.unread_for_customer, c.last_sender_id;

  return jsonb_build_object(
    'unread_for_trainer', c.unread_for_trainer,
    'unread_for_customer', c.unread_for_customer,
    'last_sender_id', c.last_sender_id
  );
end;
$$;

revoke all on function public.append_chat_message(uuid, jsonb, text) from public, anon;
grant execute on function public.append_chat_message(uuid, jsonb, text) to authenticated;
