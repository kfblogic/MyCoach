-- =============================================================================
-- ISI DOKUMEN PRIVASI — dipindahkan dari kode aplikasi ke database
-- =============================================================================
-- `legal_documents` dibuat kosong oleh BAGIAN 6, jadi halaman /privacy di situs
-- publik menampilkan "belum diterbitkan" dan editor di panel kosong — padahal
-- teksnya sudah tampil ke pengguna di aplikasi lewat
-- app/customer/privacy-policy/index.tsx.
--
-- Berkas ini menyalin teks itu APA ADANYA. Tidak ada satu kalimat pun yang
-- ditambahkan atau ditafsirkan ulang: dokumen hukum tidak boleh dikarang.
--
-- `terms` sengaja DIBIARKAN KOSONG. Tidak ada sumbernya di kode mana pun, dan
-- menuliskan syarat & ketentuan yang tidak pernah disetujui pemiliknya jauh
-- lebih berbahaya daripada halaman yang jujur mengaku belum terbit.
--
-- Aman diulang.
-- =============================================================================

update public.legal_documents
set
  body_html = $html$
<p>By proceeding with a coach booking, you agree to the following terms:</p>

<h2>1) Customer Safety &amp; Protection</h2>
<ul>
  <li>Never share your OTP, password, or verification code with anyone (including the coach).</li>
  <li>Ensure the training location is safe. If the session takes place at home, it is recommended that a family member or friend is aware of it.</li>
  <li>Keep your valuables secure.</li>
  <li>If you feel uncomfortable at any time, stop the session and contact support/the platform.</li>
</ul>

<h2>2) Schedule, Attendance, and Communication</h2>
<ul>
  <li>Ensure your address and phone number are accurate so the coach can contact you.</li>
  <li>Schedule changes are subject to the platform's policies (depending on booking status and session start time).</li>
  <li>Delays may affect the session duration in accordance with operational policies.</li>
</ul>

<h2>3) Refund Policy</h2>
<ul>
  <li>If a booking is canceled and meets the platform's refund requirements, the refund will be processed within a maximum of 3 business days.</li>
  <li>Funds will be returned to the original payment method (or according to the payment gateway's policy).</li>
  <li>Certain taxes and service fees may be non-refundable based on the payment provider's policy.</li>
</ul>

<h2>4) Agreement</h2>
<p>By continuing to use MyCoach, you confirm that you have read, understood, and agreed to all the terms above.</p>
$html$,
  published_at = coalesce(published_at, now()),
  updated_at   = now()
where slug = 'privacy'
  and coalesce(length(body_html), 0) = 0;

do $mig$
declare
  v_privacy int;
  v_terms   int;
begin
  select coalesce(length(body_html), 0) into v_privacy from public.legal_documents where slug = 'privacy';
  select coalesce(length(body_html), 0) into v_terms   from public.legal_documents where slug = 'terms';

  raise notice 'privacy: % karakter', v_privacy;
  if v_terms = 0 then
    raise notice 'terms: MASIH KOSONG — tulis sendiri lewat panel admin di /legal?doc=terms. Tidak dikarang di sini.';
  else
    raise notice 'terms: % karakter', v_terms;
  end if;
end $mig$;
