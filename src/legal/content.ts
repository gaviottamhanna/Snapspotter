/**
 * Privacy policy and terms of use, in English and Arabic.
 * Keep these in step with what the app really does, and have them reviewed by a lawyer
 * before launch. The same text should be published on the website (the stores ask for a
 * privacy policy URL).
 */
export type LegalDoc = { title: string; updated: string; sections: { heading: string; body: string }[] };

export const CONTACT_EMAIL = 'snapspotter.app@gmail.com';
/**
 * DRAFT: these texts were written to match the app, not by a lawyer. While this is true, the app
 * and the web pages show a "draft" notice. Set it to false once a lawyer has reviewed them.
 */
export const LEGAL_DRAFT = false;
/** TODO(owner): your full name or company name and address, as the lawyer advises. */
export const OPERATOR_EN = 'Gaviotta Mhanna, Rashaya, Lebanon';
export const OPERATOR_AR = 'كافيوتا مهنا، راشيا، لبنان';
const UPDATED = '2026-12-13';

export const privacy: Record<'en' | 'ar', LegalDoc> = {
  en: {
    title: 'Privacy policy',
    updated: UPDATED,
    sections: [
      {
        heading: 'Who we are',
        body: `SnapSpotter is an app for finding photo locations, photographers, studios, film makers, influencers and agencies in Lebanon. This policy explains what we collect, why, and the choices you have. We follow Lebanese Law No. 81 of 2018 on electronic transactions and personal data. SnapSpotter is operated by ${OPERATOR_EN}.`,
      },
      {
        heading: 'What we collect',
        body: '• Account: your name, email address, phone number and language.\n• What you publish: profile pages (photographer, studio, film maker, influencer, agency), photos, video links, prices and packages, regions, WhatsApp number and Instagram username you choose to add, place listings and their map pin, photos you send for a place (with the name you want credited), items and frames you list, photos for sale, jobs and mini sessions.\n• Activity in the app: messages, inquiries, saved items, reviews, reports, Hidden Gems points and discount codes, and friend invitations.\n• Identity verification (optional, for the Verified badge): photos of your ID and a selfie. They are kept in a private store only our verification team can open, and deleted once a decision is made; we keep only the result, its date and who decided.\n• Your location, only when you tap "Use my current location" or "Near me". We do not track your location in the background.\n• A push notification token for your phone, if you allow notifications.',
      },
      {
        heading: 'How we use it',
        body: 'To run your account and show your pages, to deliver messages and inquiries, to send notifications you allowed, to verify professionals and keep the community safe (reviews, reports, blocking), to process subscriptions, and to understand how the app is used so we can improve it.',
      },
      {
        heading: 'Analytics and crash reports',
        body: 'We count how the app is used (for example page views, searches, taps on "Book on WhatsApp") to show professionals their statistics and to improve the app. These counts do not include your name, email, phone number or message content. When you tap a WhatsApp or Instagram button, we record that your account asked for that contact, to apply a daily limit and stop spam. If the app crashes, a technical report (device model, app version, error) is sent so we can fix it.',
      },
      {
        heading: 'What other people see',
        body: 'Published pages, photos, reviews and places are public inside the app. Photos you send for a place, once approved by our team, show the name you chose for the credit. Private places show only an approximate area (about 1 km) until the owner shares the exact address. WhatsApp and Instagram details are shown only to signed-in users, and never to people you have blocked. Influencers’ numbers are never shown to others. The WhatsApp numbers of agencies and of people selling items or frames are not shown on the page: they are given to a signed-in user who taps the WhatsApp button. Reviews show your name and the date. When you contact someone on WhatsApp, they see your WhatsApp number, as with any WhatsApp message.',
      },
      {
        heading: 'Services we use',
        body: 'Supabase (database, sign-in and photo storage), Google (Gmail sends sign-in codes by email), Meta WhatsApp Business (sends sign-in codes on WhatsApp when you choose it), Apple App Store and Google Play with RevenueCat (subscriptions and purchases; we never see your card details), Expo (app updates and push notifications), OpenFreeMap (maps), Google Places (the studios / photographers / heritage map), Google Cloud Vision (checks uploaded photos for nudity and violence), Open-Meteo (weather), Sentry (crash reports) and PostHog (usage statistics). They process data only to provide their service to us. Bookings, prices and payments between users happen on WhatsApp, which has its own privacy policy.',
      },
      {
        heading: 'How long we keep data',
        body: 'As long as your account exists. When you delete your account in Account → Delete account, we delete your profile, pages, photos, messages, saved items and tokens. We keep only what the law or safety requires, such as anonymised reports of scams.',
      },
      {
        heading: 'Deleting your account',
        body: 'In the app: Account → Delete account. Without the app: email ' + CONTACT_EMAIL + ' from the email address of your account and write "Delete my account". We delete the account and its data within 30 days and reply to confirm.',
      },
      {
        heading: 'Your rights',
        body: 'You can see and edit your data in the app, download a copy or ask for corrections by email, turn off notifications in your phone settings, and delete your account at any time.',
      },
      {
        heading: 'Children',
        body: 'SnapSpotter is not meant for children under 13, and we do not knowingly collect their data.',
      },
      {
        heading: 'Contact',
        body: `Questions or requests: ${CONTACT_EMAIL}`,
      },
    ],
  },
  ar: {
    title: 'سياسة الخصوصية',
    updated: UPDATED,
    sections: [
      {
        heading: 'من نحن',
        body: `SnapSpotter تطبيق لإيجاد أماكن التصوير والمصوّرين والستوديوهات وصنّاع الأفلام والمؤثرين والوكالات في لبنان. توضح هذه السياسة ما نجمعه ولماذا والخيارات المتاحة لك. نلتزم بالقانون اللبناني رقم 81 لعام 2018 المتعلق بالمعاملات الإلكترونية والبيانات ذات الطابع الشخصي. يدير SnapSpotter ${OPERATOR_AR}.`,
      },
      {
        heading: 'ما الذي نجمعه',
        body: '• الحساب: اسمك وبريدك الإلكتروني ورقم هاتفك ولغتك.\n• ما تنشره: الصفحات المهنية (مصوّر، ستوديو، صانع أفلام، مؤثر، وكالة) والصور وروابط الفيديو والأسعار والباقات والمناطق ورقم واتساب واسم إنستغرام إن أضفتهما، وإعلانات الأماكن ودبوسها على الخريطة، والصور التي ترسلها لمكان ما (مع الاسم الذي تختاره لنسبتها إليك)، والأغراض والبراويز التي تعرضها، والصور المعروضة للبيع، والوظائف والجلسات القصيرة.\n• نشاطك في التطبيق: الرسائل والاستفسارات والمحفوظات والتقييمات والبلاغات ونقاط Hidden Gems ورموز الخصم ودعوات الأصدقاء.\n• التحقق من الهوية (اختياري، للحصول على شارة «موثّق»): صور بطاقة الهوية وصورة سيلفي. تُحفظ في مكان خاص لا يفتحه إلا فريق التحقق، وتُحذف بعد اتخاذ القرار، ونحتفظ فقط بالنتيجة وتاريخها ومن اتخذها.\n• موقعك، فقط عندما تضغط «استخدم موقعي الحالي» أو «بالقرب مني». لا نتتبع موقعك في الخلفية.\n• رمز الإشعارات لهاتفك، إذا سمحت بالإشعارات.',
      },
      {
        heading: 'كيف نستخدمه',
        body: 'لتشغيل حسابك وعرض صفحاتك، وإيصال الرسائل والاستفسارات، وإرسال الإشعارات التي سمحت بها، والتحقق من المحترفين والحفاظ على أمان المجتمع (التقييمات والبلاغات والحظر)، ومعالجة الاشتراكات، وفهم طريقة استخدام التطبيق لتحسينه.',
      },
      {
        heading: 'الإحصاءات وتقارير الأعطال',
        body: 'نحصي طريقة استخدام التطبيق (مثل مشاهدات الصفحات وعمليات البحث والضغط على «احجز عبر واتساب») لنعرض للمحترفين إحصاءاتهم ولتحسين التطبيق. لا تتضمن هذه الأرقام اسمك أو بريدك أو رقم هاتفك أو محتوى رسائلك. عندما تضغط زر واتساب أو إنستغرام، نسجّل أن حسابك طلب وسيلة التواصل هذه، لتطبيق حدّ يومي ومنع الإزعاج. إذا تعطّل التطبيق، يُرسل تقرير تقني (نوع الجهاز، إصدار التطبيق، الخطأ) لنصلحه.',
      },
      {
        heading: 'ما يراه الآخرون',
        body: 'الصفحات والصور والتقييمات والأماكن المنشورة عامة داخل التطبيق. الصور التي ترسلها لمكان ما تظهر، بعد موافقة فريقنا، مع الاسم الذي اخترته. الأماكن الخاصة تُظهر منطقة تقريبية فقط (حوالي 1 كم) إلى أن يشارك المالك العنوان الدقيق. تظهر معلومات واتساب وإنستغرام للمستخدمين المسجّلين فقط، ولا تظهر أبداً لمن قمت بحظرهم. لا تظهر أرقام المؤثرين للآخرين أبداً. ولا تظهر أرقام واتساب الوكالات وبائعي الأغراض والبراويز على الصفحة، بل تُعطى للمستخدم المسجّل عندما يضغط زر واتساب. تُظهر التقييمات اسمك وتاريخها. عندما تتواصل مع أحد عبر واتساب، يرى رقمك على واتساب كما في أي رسالة واتساب.',
      },
      {
        heading: 'الخدمات التي نستخدمها',
        body: 'Supabase (قاعدة البيانات وتسجيل الدخول وتخزين الصور)، وGoogle (يرسل Gmail رموز الدخول بالبريد الإلكتروني)، وMeta WhatsApp Business (يرسل رموز الدخول على واتساب عندما تختار ذلك)، وApp Store وGoogle Play مع RevenueCat (الاشتراكات والمشتريات؛ لا نرى تفاصيل بطاقتك أبداً)، وExpo (تحديثات التطبيق والإشعارات)، وOpenFreeMap (الخرائط)، وGoogle Places (خريطة الاستوديوهات والمصوّرين والتراث)، وGoogle Cloud Vision (يفحص الصور المرفوعة بحثاً عن العري والعنف)، وOpen-Meteo (الطقس)، وSentry (تقارير الأعطال) وPostHog (إحصاءات الاستخدام). تعالج هذه الجهات البيانات فقط لتقديم خدمتها لنا. الحجوزات والأسعار والدفع بين المستخدمين تتم عبر واتساب، وله سياسة خصوصية خاصة به.',
      },
      {
        heading: 'مدة الاحتفاظ بالبيانات',
        body: 'طالما حسابك موجود. عندما تحذف حسابك من الحساب ← حذف الحساب، نحذف ملفك وصفحاتك وصورك ورسائلك ومحفوظاتك ورموز الإشعارات. نحتفظ فقط بما يفرضه القانون أو الأمان، مثل بلاغات الاحتيال بعد إخفاء هوية أصحابها.',
      },
      {
        heading: 'حذف الحساب',
        body: 'في التطبيق: الحساب ← حذف الحساب. من دون التطبيق: أرسل رسالة إلى ' + CONTACT_EMAIL + ' من البريد الإلكتروني المسجّل في حسابك واكتب «احذف حسابي». نحذف الحساب وبياناته خلال 30 يومًا ونرد عليك للتأكيد.',
      },
      {
        heading: 'حقوقك',
        body: 'يمكنك رؤية بياناتك وتعديلها في التطبيق، وطلب نسخة منها أو تصحيحها عبر البريد الإلكتروني، وإيقاف الإشعارات من إعدادات هاتفك، وحذف حسابك في أي وقت.',
      },
      {
        heading: 'الأطفال',
        body: 'SnapSpotter غير مخصص للأطفال دون 13 عاماً، ولا نجمع بياناتهم عن علم.',
      },
      {
        heading: 'التواصل',
        body: `للأسئلة أو الطلبات: ${CONTACT_EMAIL}`,
      },
    ],
  },
};

export const terms: Record<'en' | 'ar', LegalDoc> = {
  en: {
    title: 'Terms of use',
    updated: UPDATED,
    sections: [
      {
        heading: 'What SnapSpotter does',
        body: 'SnapSpotter helps you discover photo locations and contact photographers, studios, creators and place owners. Bookings, prices and payments are agreed directly between you and them, usually on WhatsApp. SnapSpotter is not a party to those agreements and does not take bookings or payments for them.',
      },
      {
        heading: 'Your account',
        body: 'Give true information and keep your sign-in codes to yourself. Photographers and studios must verify their identity before their page goes live. You are responsible for what happens on your account.',
      },
      {
        heading: 'What you publish',
        body: 'Only upload photos you took or have the right to use. You keep the rights to your photos and allow SnapSpotter to show them in the app and on its web pages. No nudity, violence, hate, scams, fake profiles or misleading listings. We may remove content or suspend accounts that break these rules, and uploads may be checked automatically.',
      },
      {
        heading: 'Places and safety',
        body: 'Respect private property and ask the owner before shooting. Some places need a permit. Photographing military sites, checkpoints and army positions is not allowed in Lebanon. Follow the place warnings in the app and use your own judgement about safety and weather.',
      },
      {
        heading: 'Reviews and reports',
        body: 'Reviews must be honest and about a real contact with the professional. Report anything that looks wrong; we review reports and may hide content, warn, suspend or ban accounts.',
      },
      {
        heading: 'Subscriptions for professionals',
        body: 'Basic pages are free with up to 5 published photos. Paid plans (photographer $15/month, studio $25/month, prices may show in your currency) are billed by the App Store or Google Play and renew automatically until you cancel at least 24 hours before the end of the period. Each page can use one 2-month free trial, after it is published. When a plan ends, your page stays visible with 5 photos and the rest are kept as drafts. Refunds follow Apple\'s and Google\'s rules.',
      },
      {
        heading: 'Payments between users',
        body: 'Prices, deposits and payments for shoots, studio time or places are agreed and paid directly between users, outside the app. SnapSpotter does not hold money, guarantee payments or handle refunds between users. Agree on the details in writing (for example on WhatsApp) before you pay.',
      },
      {
        heading: 'Ending your account',
        body: 'You can delete your account at any time in Account → Delete account. Your pages, photos and messages are then removed (see the privacy policy). Subscriptions are managed by Apple or Google: cancel them in your store settings, deleting the account does not cancel them. We may suspend or close accounts that break these terms.',
      },
      {
        heading: 'Liability',
        body: 'SnapSpotter is provided as is. We are not responsible for the work, conduct, prices or no-shows of users, or for what happens at a place. Nothing in these terms limits rights you have under Lebanese law.',
      },
      {
        heading: 'Changes and law',
        body: 'We may update these terms and will tell you in the app about important changes. These terms are governed by the laws of Lebanon.',
      },
      {
        heading: 'Contact',
        body: `Questions: ${CONTACT_EMAIL}`,
      },
    ],
  },
  ar: {
    title: 'شروط الاستخدام',
    updated: UPDATED,
    sections: [
      {
        heading: 'ما يقدّمه SnapSpotter',
        body: 'يساعدك SnapSpotter على اكتشاف أماكن التصوير والتواصل مع المصوّرين والستوديوهات وصنّاع المحتوى وأصحاب الأماكن. يتم الاتفاق على الحجز والسعر والدفع مباشرة بينك وبينهم، عادةً عبر واتساب. SnapSpotter ليس طرفاً في هذه الاتفاقات ولا يستلم حجوزات أو مدفوعات عنها.',
      },
      {
        heading: 'حسابك',
        body: 'قدّم معلومات صحيحة واحتفظ برموز الدخول لنفسك. على المصوّرين والستوديوهات التحقق من هويتهم قبل نشر صفحاتهم. أنت مسؤول عمّا يحدث على حسابك.',
      },
      {
        heading: 'ما تنشره',
        body: 'ارفع فقط الصور التي التقطتها أو يحق لك استخدامها. تبقى حقوق صورك لك وتسمح لـ SnapSpotter بعرضها في التطبيق وصفحاته على الويب. ممنوع العري والعنف والكراهية والاحتيال والحسابات المزيفة والإعلانات المضللة. قد نحذف المحتوى أو نوقف الحسابات المخالفة، وقد تُفحص الصور المرفوعة تلقائياً.',
      },
      {
        heading: 'الأماكن والسلامة',
        body: 'احترم الأملاك الخاصة واطلب إذن المالك قبل التصوير. بعض الأماكن تحتاج تصريحاً. تصوير المواقع العسكرية والحواجز ومراكز الجيش ممنوع في لبنان. اتبع تحذيرات الأماكن في التطبيق وقدّر بنفسك ظروف السلامة والطقس.',
      },
      {
        heading: 'التقييمات والبلاغات',
        body: 'يجب أن تكون التقييمات صادقة وعن تواصل حقيقي مع المحترف. أبلغ عن أي شيء يبدو خاطئاً؛ نراجع البلاغات وقد نخفي المحتوى أو نوجّه تحذيراً أو نوقف الحساب أو نحظره.',
      },
      {
        heading: 'اشتراكات المحترفين',
        body: 'الصفحات الأساسية مجانية مع حتى 5 صور منشورة. الباقات المدفوعة (مصوّر 15$ شهرياً، ستوديو 25$ شهرياً، وقد تظهر الأسعار بعملتك) تُحتسب عبر App Store أو Google Play وتتجدد تلقائياً ما لم تُلغِها قبل 24 ساعة على الأقل من نهاية الفترة. لكل صفحة تجربة مجانية واحدة لمدة شهرين بعد نشرها. عند انتهاء الباقة تبقى صفحتك ظاهرة مع 5 صور وتُحفظ البقية كمسودات. يخضع الاسترداد لقواعد Apple وGoogle.',
      },
      {
        heading: 'الدفع بين المستخدمين',
        body: 'يتم الاتفاق على أسعار جلسات التصوير ووقت الستوديو والأماكن والعرابين والدفعات ودفعها مباشرة بين المستخدمين، خارج التطبيق. لا يحتفظ SnapSpotter بأي أموال ولا يضمن الدفعات ولا يتولّى الاسترداد بين المستخدمين. اتفق على التفاصيل كتابةً (مثلاً عبر واتساب) قبل أن تدفع.',
      },
      {
        heading: 'إنهاء حسابك',
        body: 'يمكنك حذف حسابك في أي وقت من الحساب ← حذف الحساب. عندها تُحذف صفحاتك وصورك ورسائلك (راجع سياسة الخصوصية). تدير Apple أو Google الاشتراكات: ألغِها من إعدادات المتجر، فحذف الحساب لا يلغيها. قد نوقف أو نغلق الحسابات التي تخالف هذه الشروط.',
      },
      {
        heading: 'المسؤولية',
        body: 'يُقدَّم SnapSpotter كما هو. لسنا مسؤولين عن عمل المستخدمين أو تصرفاتهم أو أسعارهم أو عدم حضورهم، ولا عمّا يحدث في أي مكان. لا شيء في هذه الشروط يحدّ من حقوقك بموجب القانون اللبناني.',
      },
      {
        heading: 'التعديلات والقانون',
        body: 'قد نحدّث هذه الشروط وسنبلغك في التطبيق بالتغييرات المهمة. تخضع هذه الشروط لقوانين لبنان.',
      },
      {
        heading: 'التواصل',
        body: `للأسئلة: ${CONTACT_EMAIL}`,
      },
    ],
  },
};
