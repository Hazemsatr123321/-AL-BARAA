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
];
