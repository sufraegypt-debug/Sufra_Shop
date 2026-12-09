# Sufra Keyword Ownership Map

Each indexable route owns **one** primary English target query and **one** primary Arabic target query so pages reinforce rather than compete with each other.

| Route (`/[lang]/...`) | Primary EN Query | Primary AR Query | Intent |
| --- | --- | --- | --- |
| `/` (`/[lang]`) | ready-to-cook meal kits Egypt | بوكسات وجبات جاهزة للطبخ مصر | Brand + core category home |
| `/menu` | meal kits menu Egypt | منيو بوكسات وجبات مصر | Browse all kits |
| `/category/hawawshi` | hawawshi meal kit Egypt | بوكس حواوشي جاهز للطبخ | Dish category |
| `/category/bechamel-and-pasta` | pasta bechamel meal kit Egypt | بوكس مكرونة بشاميل جاهز | Dish category |
| `/category/chicken` | chicken meal kits Egypt | بوكسات وجبات فراخ للطبخ | Protein category |
| `/category/beef` | beef meal kits Egypt | بوكسات وجبات لحمة للطبخ | Protein category |
| `/products/[slug]` | `[dish name]` ready to cook box Egypt | بوكس `[اسم الوجبة]` جاهز للطبخ | Transactional product detail |
| `/plans` | weekly meal plan Egypt | اشتراك بوكس وجبات أسبوعي مصر | Recurring plans & Sufra Wallet |
| `/how-it-works` | how meal kits work Egypt | إزاي بوكس الوجبات بيشتغل | Education & workflow |
| `/delivery/alexandria` | meal kit delivery Alexandria | توصيل وجبات جاهزة للطبخ الإسكندرية | Local service area |
| `/guides/easy-home-cooking` | easy dinner ideas Egypt | أكلات سريعة وسهلة للبيت | Informational answer page |
| `/guides/ready-meals-vs-cooking` | meal kit vs takeaway cost Alexandria | مقارنة تكلفة بوكس الطبخ بالأكل الجاهز | Commercial comparison |
| `/faq` | Sufra meal kits FAQ | الأسئلة الشائعة سفرة | AI & Search Q&A hub |
| `/sustainability` | eco friendly meal packaging Egypt | تغليف وجبات صديق للبيئة | Brand mission |
| `/partnerships` | corporate meal kit supplier Egypt | شراكات وجبات للشركات مصر | B2B commercial |
| `/partnerships/apply` | partner with Sufra Egypt | طلب شراكة سفرة | B2B lead capture |
| `/founders` | Sufra founders Egypt | مؤسسو سفرة مصر | Brand E-E-A-T |
| `/contact` | Sufra customer support Egypt | تواصل مع سفرة مصر | Support & trust |
| `/terms` | Sufra terms and conditions | الشروط والأحكام سفرة | Legal |

## Non-Indexable Utility & Private Routes
- `/{en,ar}/cart`, `/{en,ar}/login`, `/{en,ar}/signup`, `/{en,ar}/payment` -> `noindex, follow` (also excluded from `sitemap.xml` and disallowed in `robots.txt`)
- `/admin` -> `noindex, nofollow` (disallowed in `robots.txt`)
