# Agent Instructions & Guidelines

This file sets standards for AI coding assistants working on the MyCoach repository to ensure consistency, safety, and code quality.

## Coding Standards

### 1. React Native & TypeScript
- Use strict TypeScript typings. Always define props interfaces and return types for functions/hooks.
- Prefer functional components with `React.FC` or standard functions returning `React.ReactNode`.
- Keep components cohesive and single-purpose.
- **Reusability rule**: Jika logika atau komponen yang sama dipakai di ≥2 tempat, ekstrak jadi shared component/hook/util. Lokasi:
  - UI component → `components/customer/` atau `components/ui/`
  - Hook logic → `hooks/` (subfolder sesuai domain)
  - Pure helper function → `lib/` atau inline util file
  - Jangan duplikat kode — refactor ke shared sebelum commit jika duplikasi terdeteksi.

### 2. Styling (NativeWind & Responsive Design)
- Use Tailwind CSS utility classes via NativeWind.
- For sizes, dimensions, and paddings, use `widthPercentageToDP` (wp) and `heightPercentageToDP` (hp) from `react-native-responsive-screen` to ensure tablet/mobile responsiveness.
- Avoid hardcoding absolute pixels for widths/heights, margins, or fonts.

### 3. Theme Compliance (Light / Dark Mode)
- Always check the current active theme using the custom hook:
  ```typescript
  import { useTheme } from "@hooks/useTheme";
  const { theme, colors } = useTheme();
  ```
- Ensure background gradients utilize `colors.gradient`.
- Ensure text, card borders, and list items have high contrast in both themes. Do not hardcode text colors as `text-white` unless the section is strictly dark-only.
- For primary screens (such as Welcome, SignUp index, and RoleSelect), implement a glassmorphic floating theme toggle in the top-right corner for quick user switching.
- Ensure all complex modular helpers (such as AddressHierarchyPicker) call the theme hook and transition backgrounds/inputs cleanly between themes.

### 4. Supabase Queries & Error Logging
- Use the imported `@lib/supabase` instance.
- Safely catch errors in asynchronous blocks. Use the `logErrorToServer` utility when handling error states:
  ```typescript
  try {
    // query
  } catch (error: any) {
    logErrorToServer({ error, tag: "ScreenName:ActionName" });
    Alert.alert("Error", error.message);
  }
  ```

## Working with Workspace Tools
- **Code Edits:** Use localized edit tools (like `replace_file_content` or `multi_replace_file_content`) to target specific line numbers rather than rewriting entire files.
- **Terminal Execution:** When running commands, specify the exact command and correct path, ensuring compatibility with the Windows terminal environment.

## Git Commit & Branching Rules
- Before committing or pushing changes, always ask the user whether they want the changes committed to the GitHub repository [`kfblogic/MyCoach`](https://github.com/kfblogic/MyCoach).
- The default target branch is `main`.
- If the work is a new feature, larger change, or experimental update, offer to create or use a separate feature branch instead of committing directly to `main`.
- Do not create commits, branches, or push to the remote repository unless the user explicitly approves it.
- Use **Conventional Commits** for every commit message:
  - `feat: ...` for new features
  - `fix: ...` for bug fixes
  - `docs: ...` for documentation-only updates
  - `style: ...` for styling or formatting-only changes
  - `refactor: ...` for code restructuring without behavior changes
  - `test: ...` for tests
  - `chore: ...` for maintenance tasks
- Keep commit messages concise, imperative, and scoped to the actual change, for example `feat(trainer): add theme-aware dashboard`.

## Documentation Synchronization Rules
- **Rule of Documentation (Wajib):** Setiap kali ada perubahan pada script (kode program), tampilan (UI), ataupun logika alur program, AI coding assistant **WAJIB** memperbarui file dokumentasi terkait (`agents.md`, `context.md`, atau `design.md`) agar dokumentasi selalu akurat dan sinkron dengan kode riil.
  - Perubahan gaya styling, visual, tema, dan panduan UI harus didokumentasikan di [design.md](design.md).
  - Perubahan arsitektur, alur logika bisnis utama, struktur folder, dan ketergantungan teknologi harus didokumentasikan di [context.md](context.md).
  - Standar coding baru, aturan agen, dan panduan implementasi teknis harus didokumentasikan di [agents.md](agents.md).
