# Taste — Domain

- Defines attendance metrics as "non-alfa": only `alfa` counts as absence; `sakit` (sick), `izin` (permit), and `hadir` (present) are treated as present. Attendance percentage = (sakit + izin + hadir) / total × 100%. Confidence: 0.85
- User accounts for specific roles (e.g., walikelas) are not created standalone but are generated/linked from existing domain entity tables (e.g., tabel guru). The role derives its identity and data scope from the underlying domain entity. Confidence: 0.8
