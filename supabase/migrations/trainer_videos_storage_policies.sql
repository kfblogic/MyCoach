-- trainer-videos bucket: public read, trainer manages own folder (trainer/<uid>/...)
create policy "trainer-videos public read"
  on storage.objects for select
  using (bucket_id = 'trainer-videos');

create policy "trainer-videos owner insert"
  on storage.objects for insert
  with check (bucket_id = 'trainer-videos' and (storage.foldername(name))[2] = auth.uid()::text);

create policy "trainer-videos owner update"
  on storage.objects for update
  using (bucket_id = 'trainer-videos' and (storage.foldername(name))[2] = auth.uid()::text);

create policy "trainer-videos owner delete"
  on storage.objects for delete
  using (bucket_id = 'trainer-videos' and (storage.foldername(name))[2] = auth.uid()::text);
