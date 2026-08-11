# Taste — Domain

- Defines attendance metrics as "non-alfa": only `alfa` counts as absence; `sakit` (sick), `izin` (permit), and `hadir` (present) are treated as present. Attendance percentage = (sakit + izin + hadir) / total × 100%. Confidence: 0.85
- User accounts for specific roles (e.g., walikelas) are not created standalone but are generated/linked from existing domain entity tables (e.g., tabel guru). The role derives its identity and data scope from the underlying domain entity. Confidence: 0.8
- Incomplete attendance (guru belum absen) is communicated via WhatsApp to a dedicated secretary group (configured via `whatsapp_settings.secretary_group`), not sent individually to each teacher. Confidence: 0.6
- WhatsApp notification content should be a brief recap ("rekap aja"), not overly detailed — e.g., a per-class count like "Kelas X-1: 3 guru belum absen" instead of listing each teacher's name and subject. Confidence: 0.7
