-- =============================================================================
-- ISI SYARAT & KETENTUAN
-- =============================================================================
-- Ditulis atas permintaan eksplisit pemilik produk. SETIAP KETENTUAN DI SINI
-- DITURUNKAN DARI PERILAKU APLIKASI YANG SUDAH TERVERIFIKASI, bukan dari
-- template hukum umum:
--
--   * lead time 1 jam                 -> MIN_LEAD_HOURS di calendarsessions.tsx
--   * sesi butuh konfirmasi trainer   -> pending_confirmation -> upcoming
--   * batal otomatis T-30 menit       -> pending_confirmation_auto_cancel.sql
--   * satu sesi berjalan per trainer  -> useTrainerCalendarRealtime.startSession
--   * pajak & biaya layanan           -> payment_settings, diatur admin
--   * 1 poin customer = Rp1.000       -> lib/customer/points.ts
--   * 1 poin trainer = Rp1, tarik min. di atas Rp10.000 -> trainer_submit_withdraw
--   * verifikasi identitas trainer    -> verifications.status = approved
--   * chat dipantau, admin tidak bisa mengirim/menghapus -> trigger DB
--   * PIN untuk transaksi             -> lib/customer/pinGate.ts, AppLockGate
--
-- INI BUKAN NASIHAT HUKUM. Dokumen ini menjelaskan cara kerja layanan dengan
-- jujur, tapi belum ditinjau penasihat hukum dan tidak memuat klausul yurisdiksi,
-- batasan tanggung jawab, maupun penyelesaian sengketa yang biasanya diminta.
-- Tinjau dan sesuaikan lewat panel admin di /legal?doc=terms sebelum diandalkan.
--
-- Bahasanya Inggris, mengikuti dokumen privasi dan situs publik. Aman diulang.
-- =============================================================================

update public.legal_documents
set
  body_html = $html$
<p>These Terms govern your use of the My Coach ID application and website. By creating an account or booking a session, you agree to them.</p>

<h2>1) Accounts</h2>
<ul>
  <li>You must provide accurate information and keep your account credentials private. Never share your OTP, password, or PIN with anyone, including a coach or someone claiming to represent My Coach ID.</li>
  <li>Coaches must complete identity verification before their profile becomes visible to members. Until verification is approved, coaching features remain locked.</li>
  <li>You may deactivate your account from the app at any time. A deactivated coach no longer appears in search results.</li>
  <li>We may block or suspend an account that violates these Terms. You will be notified in the app and by email, with the reason stated.</li>
</ul>

<h2>2) Booking Sessions</h2>
<ul>
  <li>Sessions must be booked at least one hour before the intended start time.</li>
  <li>A new booking is created with the status <strong>pending confirmation</strong>. It is not confirmed until the coach accepts it. Payment alone does not confirm a session.</li>
  <li>If a coach has not responded by 30 minutes before the start time, the session is cancelled automatically.</li>
  <li>A coach can run only one session at a time, and sessions must be started in chronological order.</li>
  <li>Session times, locations, and participants are shown in the app for both parties. Please keep your address and phone number accurate so your coach can reach you.</li>
</ul>

<h2>3) Prices, Taxes, and Fees</h2>
<ul>
  <li>Each coach sets their own price per session for each service they offer.</li>
  <li>Tax and the platform service fee are applied on top of the session price. Both rates are set by My Coach ID and are shown in full on the checkout screen before you pay.</li>
  <li>The amount displayed at checkout is the amount charged. There are no hidden additions after payment.</li>
</ul>

<h2>4) Points</h2>
<ul>
  <li>Members hold points that can be topped up and used toward bookings. One member point equals Rp1,000.</li>
  <li>Coach earnings are recorded as points, where one coach point equals Rp1.</li>
  <li>Coaches may request a withdrawal to a registered bank account. A service fee of Rp10,000 is deducted from each request, and the request amount must exceed that fee.</li>
  <li>Points are deducted at the moment a withdrawal is requested. The bank transfer is performed by My Coach ID after the request is reviewed.</li>
</ul>

<h2>5) Cancellation and Refunds</h2>
<ul>
  <li>If a booking is cancelled and meets the refund requirements, the refund is processed within a maximum of three business days.</li>
  <li>Funds are returned to the original payment method, subject to the payment provider's policy.</li>
  <li>Certain taxes and service fees may be non-refundable, depending on the payment provider.</li>
  <li>If a coach does not start a confirmed session, the session is cancelled and the charge is reviewed.</li>
</ul>

<h2>6) Conduct and Safety</h2>
<ul>
  <li>Treat coaches and members with respect. Harassment, discrimination, and unsafe behaviour are grounds for immediate suspension.</li>
  <li>Make sure the training location is safe. If a session takes place at your home, we recommend that a family member or friend is aware of it.</li>
  <li>Stop any session in which you feel unsafe and contact support.</li>
  <li>Do not arrange payment outside the app. Transactions made outside My Coach ID are not covered by these Terms and cannot be refunded or mediated by us.</li>
</ul>

<h2>7) Health</h2>
<ul>
  <li>Answer the health assessment honestly. Your coach uses it to select exercises and adjust intensity.</li>
  <li>My Coach ID does not provide medical advice. Consult a qualified professional before starting a new training programme, especially if you have an injury or a medical condition.</li>
  <li>You take part in physical training at your own risk.</li>
</ul>

<h2>8) Content and Messages</h2>
<ul>
  <li>Messages between members and coaches are stored so that both parties keep a record of what was agreed.</li>
  <li>Our administrators can read conversations when investigating a complaint or a safety report. Administrators cannot send messages on your behalf and cannot delete messages; this is enforced by the database, not only by the interface.</li>
  <li>Reviews, videos, and comments may be hidden if they breach these Terms. Hidden content is retained as evidence rather than deleted.</li>
</ul>

<h2>9) Changes</h2>
<p>We may update these Terms as the service changes. The version number and publication date are shown on this page. Continuing to use My Coach ID after an update means you accept the revised Terms.</p>

<h2>10) Contact</h2>
<p>For questions about these Terms, or to report a problem with a session, contact us through Help &amp; Support in the app.</p>
$html$,
  published_at = coalesce(published_at, now()),
  updated_at   = now(),
  version      = greatest(coalesce(version, 1), 1)
where slug = 'terms';

do $mig$
declare
  v_len   integer;
  v_terbit boolean;
begin
  select coalesce(length(body_html), 0), published_at is not null
    into v_len, v_terbit
  from public.legal_documents where slug = 'terms';

  raise notice 'terms: % karakter, terbit: %', v_len, v_terbit;
end $mig$;
