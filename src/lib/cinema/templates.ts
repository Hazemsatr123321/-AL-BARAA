import type { CinemaTemplate } from "./types";

export const CINEMA_TEMPLATES: CinemaTemplate[] = [
  {
    version: 1, id: "oud-noir", name: "عطر | عود نوار", category: "العطور والمنتجات الفاخرة",
    description: "افتتاح أسود، وهج كهرماني، ثم اسم المنتج في ختام أنيق.",
    ratio: "9:16",
    scenes: [
      { duration: 3, headline: "حكاية تبدأ من الأثر", caption: "إصدار استثنائي", background: "#100d0a", accent: "#d8ad6a", effect: "zoom-in" },
      { duration: 4, headline: "عود نوار", caption: "نفحات تبقى", background: "#21170f", accent: "#e7c28a", effect: "pan-left" },
      { duration: 3, headline: "اكتشف عطرك", caption: "متوفر الآن", background: "#0c0b0a", accent: "#d8ad6a", effect: "none" },
    ],
  },
  {
    version: 1, id: "atelier-form", name: "أزياء | أتيليه", category: "الملابس والأزياء",
    description: "إيقاع تحريري هادئ يبرز اسم المجموعة وتفاصيلها.",
    ratio: "4:5",
    scenes: [
      { duration: 3, headline: "خطوط تروي حكاية", caption: "مجموعة الموسم", background: "#eee9e1", accent: "#8d4e39", effect: "pan-right" },
      { duration: 4, headline: "صُنعت لتُرى", caption: "تصميم يلتقي بالتفاصيل", background: "#d7c8b6", accent: "#482e27", effect: "zoom-in" },
      { duration: 3, headline: "ارتدِ حضورك", caption: "اكتشف المجموعة", background: "#f5f1eb", accent: "#8d4e39", effect: "none" },
    ],
  },
  {
    version: 1, id: "signal-tech", name: "تقنية | سيغنال", category: "الإلكترونيات والهواتف والتطبيقات",
    description: "تباين تقني واضح مع انتقالات سريعة ومساحة للمزايا.",
    ratio: "16:9",
    scenes: [
      { duration: 2.5, headline: "خطوة أبعد", caption: "تقنية تنسجم مع يومك", background: "#07121d", accent: "#58d3e8", effect: "zoom-in" },
      { duration: 4, headline: "قوة في كل تفصيل", caption: "أداء • تصميم • اتصال", background: "#102536", accent: "#80e6f3", effect: "pan-left" },
      { duration: 3, headline: "ابدأ التجربة", caption: "متوفر الآن", background: "#07121d", accent: "#58d3e8", effect: "none" },
    ],
  },
  {
    version: 1, id: "table-story", name: "مطعم | حكاية المائدة", category: "المطاعم والمقاهي والأغذية",
    description: "دفء بصري وعناوين قصيرة لافتتاح أو طبق جديد.",
    ratio: "9:16",
    scenes: [
      { duration: 3, headline: "نكهة تجمعنا", caption: "طازج كل يوم", background: "#24140e", accent: "#efad68", effect: "zoom-in" },
      { duration: 4, headline: "من مطبخنا إليك", caption: "مكونات مختارة بعناية", background: "#3a2015", accent: "#f3c58e", effect: "pan-right" },
      { duration: 3, headline: "ننتظرك اليوم", caption: "اطلب أو تفضل بزيارتنا", background: "#1b100c", accent: "#efad68", effect: "none" },
    ],
  },
  {
    version: 1, id: "new-horizon", name: "عقار | أفق جديد", category: "العقارات والفنادق والسياحة",
    description: "تكوين واسع ورسائل متدرجة للمشاريع والوجهات.",
    ratio: "16:9",
    scenes: [
      { duration: 3, headline: "مساحة لحياة أجمل", caption: "وجهتك تبدأ هنا", background: "#10221e", accent: "#a9d4bc", effect: "pan-left" },
      { duration: 4, headline: "تفاصيل تصنع الفرق", caption: "موقع • تصميم • راحة", background: "#1c3730", accent: "#d0ead7", effect: "zoom-in" },
      { duration: 3, headline: "اكتشف وجهتك", caption: "احجز موعدك الآن", background: "#10221e", accent: "#a9d4bc", effect: "none" },
    ],
  },
  {
    version: 1, id: "brand-momentum", name: "علامة تجارية | زخم", category: "الشركات والخدمات والمتاجر والمواقع",
    description: "افتتاح قوي، تعريف موجز بالخدمة، ودعوة مباشرة للتواصل.",
    ratio: "1:1",
    scenes: [
      { duration: 3, headline: "أفكار تتحول إلى أثر", caption: "حلول تناسب طموحك", background: "#161323", accent: "#c4a8ff", effect: "zoom-in" },
      { duration: 4, headline: "معك في كل خطوة", caption: "خبرة • عناية • نتائج", background: "#26203d", accent: "#d7c7ff", effect: "pan-right" },
      { duration: 3, headline: "لنبدأ معاً", caption: "تواصل معنا اليوم", background: "#161323", accent: "#c4a8ff", effect: "none" },
    ],
  },
  {
    version: 1, id: "opening-day", name: "افتتاح | يوم جديد", category: "الافتتاحات والمناسبات",
    description: "إعلان افتتاح قابل للتخصيص مع إبراز التاريخ والموقع.",
    ratio: "4:5",
    scenes: [
      { duration: 3, headline: "موعدنا اقترب", caption: "استعدوا لتجربة مختلفة", background: "#171116", accent: "#f2aa84", effect: "zoom-in" },
      { duration: 4, headline: "افتتاحنا الكبير", caption: "أضف التاريخ والموقع هنا", background: "#351e24", accent: "#ffd1b5", effect: "pan-left" },
      { duration: 3, headline: "نفرح بوجودكم", caption: "أهلاً بكم", background: "#171116", accent: "#f2aa84", effect: "none" },
    ],
  },
  {
    version: 1, id: "cinema-trailer", name: "إعلان سينمائي | تريلر", category: "الإعلانات السينمائية",
    description: "ثلاث لقطات بنصوص قليلة وإيقاع بصري درامي.",
    ratio: "16:9",
    scenes: [
      { duration: 3, headline: "كل قصة تبدأ بلحظة", caption: "", background: "#111318", accent: "#f5c46a", effect: "pan-left" },
      { duration: 4, headline: "اصنع لحظتك", caption: "اسم المنتج أو الفكرة", background: "#20232a", accent: "#f5c46a", effect: "zoom-in" },
      { duration: 3, headline: "قريباً", caption: "اكتب دعوتك هنا", background: "#111318", accent: "#f5c46a", effect: "none" },
    ],
  },
  {
    version: 1, id: "luxury-launch", name: "عرض فاخر | إطلاق محدود", category: "المنتجات الفاخرة والعطور",
    description: "افتتاح درامي، عرض تفصيلي، ورسالة حصرية أصلية قابلة للتخصيص.",
    ratio: "9:16",
    scenes: [
      { duration: 3, headline: "اختيار استثنائي", caption: "إصدار مميز", background: "#090909", accent: "#c9a76a", effect: "zoom-in", transition: "crossfade", transitionDuration: 0.8 },
      { duration: 4, headline: "صُنع ليبقى", caption: "تفاصيل تلامس الحواس", background: "#19130d", accent: "#e0c28a", effect: "pan-left", transition: "wipe-left", transitionDuration: 0.7 },
      { duration: 3, headline: "احجز حقك حصرياً", caption: "كمية محدودة", background: "#090909", accent: "#c9a76a", effect: "none" },
    ],
  },
  {
    version: 1, id: "auto-motion", name: "سيارة | حركة متقدمة", category: "السيارات والتجارب",
    description: "تكوين واسع للحركة والتصميم والأداء مع استبدال كامل للمواد.",
    ratio: "16:9",
    scenes: [
      { duration: 2.5, headline: "تحرك بثقة", caption: "تصميم جديد", background: "#080d12", accent: "#79b9d1", effect: "pan-left", transition: "wipe-left", transitionDuration: 0.5 },
      { duration: 4, headline: "قوة بلا ضجيج", caption: "أداء • تحكم • راحة", background: "#111921", accent: "#c0dbe6", effect: "zoom-in", transition: "crossfade", transitionDuration: 0.6 },
      { duration: 3.5, headline: "ابدأ رحلتك", caption: "احجز تجربة قيادة", background: "#080d12", accent: "#79b9d1", effect: "none" },
    ],
  },
  {
    version: 1, id: "phone-launch", name: "هاتف | إطلاق ذكي", category: "الهواتف والتقنية",
    description: "مشاهد متدرجة لعرض الشاشة والكاميرا والبطارية والاتصال.",
    ratio: "9:16",
    scenes: [
      { duration: 2.5, headline: "مستقبل في يدك", caption: "تصميم حديث", background: "#08131e", accent: "#62bde0", effect: "zoom-in", transition: "crossfade", transitionDuration: 0.5 },
      { duration: 3.5, headline: "كاميرا تلتقط التفاصيل", caption: "صور أوضح في كل لحظة", background: "#102737", accent: "#91d4ef", effect: "pan-right", transition: "wipe-right", transitionDuration: 0.5 },
      { duration: 3, headline: "اكتشف الجهاز", caption: "قارن واعرف المزيد", background: "#08131e", accent: "#62bde0", effect: "none" },
    ],
  },
  {
    version: 1, id: "app-flow", name: "تطبيق | رحلة سريعة", category: "التطبيقات والمواقع",
    description: "عرض مبسط لخطوات الاستخدام وفائدة التطبيق ودعوة مباشرة.",
    ratio: "1:1",
    scenes: [
      { duration: 3, headline: "كل ما تحتاجه في مكان واحد", caption: "تجربة أسهل", background: "#131522", accent: "#9cc4ff", effect: "zoom-in", transition: "crossfade", transitionDuration: 0.5 },
      { duration: 3.5, headline: "خطوات واضحة", caption: "افتح • اختر • أنجز", background: "#20243a", accent: "#c2d7ff", effect: "pan-left", transition: "wipe-left", transitionDuration: 0.5 },
      { duration: 3, headline: "ابدأ مجاناً", caption: "حمّل التطبيق أو افتح الموقع", background: "#131522", accent: "#9cc4ff", effect: "none" },
    ],
  },
  {
    version: 1, id: "real-estate-tour", name: "عقار | جولة استثمارية", category: "العقارات والمشاريع",
    description: "قوالب واسعة لعرض الموقع والمزايا وأرقام التواصل والمواعيد.",
    ratio: "16:9",
    scenes: [
      { duration: 3, headline: "استثمار له مكان", caption: "مشروع قيد التحقق", background: "#10201c", accent: "#a8cbb7", effect: "pan-right", transition: "crossfade", transitionDuration: 0.7 },
      { duration: 4, headline: "مساحات مصممة للحياة", caption: "الموقع • الجودة • الخصائص", background: "#1c352f", accent: "#d2e5d9", effect: "zoom-in", transition: "wipe-right", transitionDuration: 0.6 },
      { duration: 3, headline: "احجز عرضك", caption: "اتصل لتأكيد التفاصيل المتاحة", background: "#10201c", accent: "#a8cbb7", effect: "none" },
    ],
  },
  {
    version: 1, id: "restaurant-kitchen", name: "مطعم | من المطبخ", category: "المطاعم والأغذية",
    description: "إيقاع دافئ لعرض المكونات والطبق والخدمة والزيارة.",
    ratio: "4:5",
    scenes: [
      { duration: 2.5, headline: "طازج منذ البداية", caption: "مكونات مختارة", background: "#28150d", accent: "#edaf70", effect: "zoom-in", transition: "crossfade", transitionDuration: 0.5 },
      { duration: 4, headline: "نفسك سيعرف الطعم", caption: "اطلب طعامك المفضل", background: "#4a2818", accent: "#f2c78f", effect: "pan-left", transition: "wipe-left", transitionDuration: 0.6 },
      { duration: 3, headline: "ننتظرك اليوم", caption: "الموقع وساعات العمل", background: "#28150d", accent: "#edaf70", effect: "none" },
    ],
  },
  {
    version: 1, id: "opening-social", name: "افتتاح | كشف الحضور", category: "الافتتاحات والعروض",
    description: "صورة افتتاح سريعة مع عداد زمني نصي ودعوة للحضور.",
    ratio: "9:16",
    scenes: [
      { duration: 2.5, headline: "شيء جديد قادم", caption: "راقب الإعلان", background: "#1b1217", accent: "#ef9e86", effect: "zoom-in", transition: "cut" },
      { duration: 4, headline: "التاريخ والمكان هنا", caption: "أضف التفاصيل الفعلية للمشروع", background: "#3a2027", accent: "#ffd1b8", effect: "pan-right", transition: "crossfade", transitionDuration: 0.6 },
      { duration: 3, headline: "نرحب بكم", caption: "احجز حضورك", background: "#1b1217", accent: "#ef9e86", effect: "none" },
    ],
  },
  {
    version: 1, id: "corporate-documentary", name: "شركة | حكاية موثوقة", category: "الشركات والمؤسسات",
    description: "أسلوب وثائقي للشركات والخدمات مع استبدال الأرقام والمواد.",
    ratio: "16:9",
    scenes: [
      { duration: 3.5, headline: "من خبرة إلى أثر", caption: "تعرفوا علينا", background: "#111820", accent: "#88b4cf", effect: "pan-left", transition: "crossfade", transitionDuration: 0.8 },
      { duration: 4.5, headline: "نخدم أهدافكم", caption: "حلول قابلة للتخصيص", background: "#1d2a34", accent: "#bdd6e5", effect: "zoom-in", transition: "wipe-left", transitionDuration: 0.7 },
      { duration: 3, headline: "لنبدأ مشروعكم", caption: "تواصلوا معنا", background: "#111820", accent: "#88b4cf", effect: "none" },
    ],
  },
];
