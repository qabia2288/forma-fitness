# Forma — release baseline 0.4.0

Базовая проверка Android: 2026-10-11; повторный CI-прогон: 2026-12-14

Этот документ фиксирует состояние проекта перед дальнейшей разработкой. Локальный
результат не заменяет проверку GitHub Actions и запуск на физических устройствах.

## Окружение

- Expo: 55
- React Native: 0.83.2
- React: 19.2.0
- TypeScript: 5.9.2
- Node локальной проверки: 24.21.0
- Node в CI: 22.13.0
- Пакеты установлены через `npm ci`

## Автоматические проверки

| Проверка | Команда | Результат |
|---|---|---|
| TypeScript | `npm run typecheck` | пройдено |
| Domain/repository/storage tests | `npm test` | 65 passed |
| Web production export | `npm run build` | пройдено |
| Android debug APK | `:app:assembleDebug` | пройдено |

Web-сборка создала каталог `dist`. GitHub Actions повторил typecheck, все 65 тестов и web export на
Ubuntu с Node 22.13.0 2026-12-14; сборка сохранена как artifact. Android debug APK относится к проверке 2026-10-11 и не пересобирался в этом CI-прогоне.

Android debug APK создан в `android/app/build/outputs/apk/debug/app-debug.apk`.
Это подтверждает native-компиляцию и manifest merge, но не заменяет запуск на
физическом телефоне.

## Проверено по исходникам и тестам

- SQLite-транзакции и миграции;
- идемпотентность записей тренировок, воды и питания;
- восстановление после ошибок записи;
- гостевые и аккаунтные scope boundaries;
- optimistic concurrency для cloud snapshot;
- перенос SQLite snapshot между native-style и web adapters;
- резервная копия и транзакционное восстановление;
- цели тренировок, история и календарь;
- алгоритмы Health и обработка интервалов сна;
- расчёты Gym Rush;
- настройки локальных напоминаний.

## Не является подтверждённым этим baseline

- реальный Android/iOS smoke-test;
- Health Connect на физическом Android;
- HealthKit на физическом iPhone;
- VoiceOver и TalkBack;
- доставка native-уведомлений;
- восстановление после завершения процесса ОС;
- пользовательская регистрация и recovery с внешним email через SMTP;
- полный двухустройственный cloud round-trip;
- публикация в Google Play и App Store.

## Следующий quality gate

Перед публичным релизом должны быть закрыты все пункты из
`docs/DEVICE-TEST-MATRIX.md`, настроена публичная email-доставка Supabase и
проверен CI после отправки workflow в GitHub.
