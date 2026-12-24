# Ссылки с UTM-метками для di.3D

Адрес сайта: https://site-production-c45280a9.up.railway.app/

Правила меток: только маленькие латинские буквы, без пробелов, цифр и знаков. Значения везде одни и те же слова для одних и тех же вещей, чтобы в Google Analytics не получилось «Instagram» и «instagram» как два разных источника.

## Ссылки

**Описание профиля «di.3D» в Instagram**
https://site-production-c45280a9.up.railway.app/?utm_source=instagram&utm_medium=social&utm_campaign=launch&utm_content=bio

**Сторис в Instagram**
https://site-production-c45280a9.up.railway.app/?utm_source=instagram&utm_medium=social&utm_campaign=launch&utm_content=stories

**Сообщение в Telegram**
https://site-production-c45280a9.up.railway.app/?utm_source=telegram&utm_medium=messenger&utm_campaign=launch&utm_content=message

**Карточка бизнеса на Google Картах**
https://site-production-c45280a9.up.railway.app/?utm_source=google&utm_medium=organic&utm_campaign=launch&utm_content=maps

**Листовка с QR-кодом** (QR-код делайте именно из этой ссылки)
https://site-production-c45280a9.up.railway.app/?utm_source=flyer&utm_medium=qr&utm_campaign=launch&utm_content=leaflet

## Что значит каждая часть (на примере ссылки из Instagram-профиля)

`https://site-production-c45280a9.up.railway.app/?utm_source=instagram&utm_medium=social&utm_campaign=launch&utm_content=bio`

- `https://site-production-c45280a9.up.railway.app/` — адрес сайта, куда попадёт человек. Всё, что идёт дальше, на вид страницы не влияет.
- `?` — знак «дальше идут метки». Он ставится один раз.
- `utm_source=instagram` — откуда пришёл человек: площадка. Здесь Instagram.
- `utm_medium=social` — тип канала: соцсети. В остальных ссылках: `messenger` — мессенджер, `organic` — бесплатный поиск и карты, `qr` — QR-код с бумаги.
- `utm_campaign=launch` — название кампании. Оно одно для всех ссылок, поэтому в Analytics их можно собрать в один отчёт.
- `utm_content=bio` — конкретное место внутри площадки. Так отличаются профиль (`bio`) и сторис (`stories`) в одном Instagram.
- `&` — разделитель между метками.

В Google Analytics метки появляются в «Отчёты» → «Привлечение» → «Привлечение трафика».

## Что нужно знать

- Метки считаются, только если человек нажал «Прийняти» в баннере согласия. Если нажал «Відхилити», в Analytics он не попадёт.
- У листовки QR-код из длинной ссылки получается плотнее, но сканируется нормально. Перед печатью проверьте его телефоном.
- Для следующей рекламы, акции или листовки меняйте только `utm_campaign` (например, на `newyear`), остальные слова оставляйте теми же.
- В заявку, которая приходит вам в Telegram и в базу, источник пока не попадает. Метки видит только Analytics.
