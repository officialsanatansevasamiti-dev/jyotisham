/**
 * Vedic Panchang (Drik Ganita) Master Constants & Lookup Metadata
 * Pure domain reference definitions (zero mock/sample data).
 */

export const RASHI_NAMES_HI = [
  'मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या',
  'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुंभ', 'मीन'
] as const;

export const RASHI_NAMES_EN = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'
] as const;

export interface LagnaMeta {
  rashiHi: string;
  rashiEn: string;
  nature: string;      // चर, स्थिर, द्विस्वभाव
  swami: string;       // ग्रह स्वामी
  tatva: string;       // अग्नि, पृथ्वी, वायु, जल
}

export const LAGNA_META: readonly LagnaMeta[] = [
  { rashiHi: 'मेष', rashiEn: 'Aries', nature: 'चर', swami: 'मंगल', tatva: 'अग्नि' },
  { rashiHi: 'वृषभ', rashiEn: 'Taurus', nature: 'स्थिर', swami: 'शुक्र', tatva: 'पृथ्वी' },
  { rashiHi: 'मिथुन', rashiEn: 'Gemini', nature: 'द्विस्वभाव', swami: 'बुध', tatva: 'वायु' },
  { rashiHi: 'कर्क', rashiEn: 'Cancer', nature: 'चर', swami: 'चन्द्रमा', tatva: 'जल' },
  { rashiHi: 'सिंह', rashiEn: 'Leo', nature: 'स्थिर', swami: 'सूर्य', tatva: 'अग्नि' },
  { rashiHi: 'कन्या', rashiEn: 'Virgo', nature: 'द्विस्वभाव', swami: 'बुध', tatva: 'पृथ्वी' },
  { rashiHi: 'तुला', rashiEn: 'Libra', nature: 'चर', swami: 'शुक्र', tatva: 'वायु' },
  { rashiHi: 'वृश्चिक', rashiEn: 'Scorpio', nature: 'स्थिर', swami: 'मंगल', tatva: 'जल' },
  { rashiHi: 'धनु', rashiEn: 'Sagittarius', nature: 'द्विस्वभाव', swami: 'गुरु', tatva: 'अग्नि' },
  { rashiHi: 'मकर', rashiEn: 'Capricorn', nature: 'चर', swami: 'शनि', tatva: 'पृथ्वी' },
  { rashiHi: 'कुंभ', rashiEn: 'Aquarius', nature: 'स्थिर', swami: 'शनि', tatva: 'वायु' },
  { rashiHi: 'मीन', rashiEn: 'Pisces', nature: 'द्विस्वभाव', swami: 'गुरु', tatva: 'जल' }
] as const;

export const NAKSHATRAS_HI = [
  'अश्विनी', 'भरणी', 'कृत्तिका', 'रोहिणी', 'मृगशिरा', 'आर्द्रा', 'पुनर्वसु', 'पुष्य', 'आश्लेषा',
  'मघा', 'पूर्वा फाल्गुनी', 'उत्तरा फाल्गुनी', 'हस्त', 'चित्रा', 'स्वाति', 'विशाखा', 'अनुराधा', 'ज्येष्ठा',
  'मूल', 'पूर्वाषाढ़ा', 'उत्तराषाढ़ा', 'श्रवण', 'धनिष्ठा', 'शतभिषा', 'पूर्वाभाद्रपद', 'उत्तराभाद्रपद', 'रेवती'
] as const;

export const NAKSHATRAS_EN = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha',
  'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
  'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'
] as const;

export const NAKSHATRA_LORDS_HI = [
  'केतु', 'शुक्र', 'सूर्य', 'चन्द्रमा', 'मंगल', 'राहु', 'गुरु', 'शनि', 'बुध',
  'केतु', 'शुक्र', 'सूर्य', 'चन्द्रमा', 'मंगल', 'राहु', 'गुरु', 'शनि', 'बुध',
  'केतु', 'शुक्र', 'सूर्य', 'चन्द्रमा', 'मंगल', 'राहु', 'गुरु', 'शनि', 'बुध'
] as const;

export const TITHIS_HI = [
  'प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पञ्चमी', 'षष्ठी', 'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी', 'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी', 'पूर्णिमा',
  'प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पञ्चमी', 'षष्ठी', 'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी', 'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी', 'अमावस्या'
] as const;

export const TITHIS_EN = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima',
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Amavasya'
] as const;

export const YOGAS_HI = [
  'विष्कम्भ', 'प्रीति', 'आयुष्मान', 'सौभाग्य', 'शोभन', 'अतिगण्ड', 'सुकर्मा', 'धृति', 'शूल', 'गण्ड',
  'वृद्धि', 'ध्रुव', 'व्याघात', 'हर्षण', 'वज्र', 'सिद्धि', 'व्यतीपात', 'वरीयान', 'परिघ', 'शिव',
  'सिद्ध', 'साध्य', 'शुभ', 'शुक्ल', 'ब्रह्म', 'ऐन्द्र', 'वैधृति'
] as const;

export const YOGAS_EN = [
  'Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda', 'Sukarma', 'Dhriti', 'Shula', 'Ganda',
  'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyan', 'Parigha', 'Shiva',
  'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti'
] as const;

/**
 * 7 movable (char) karans + 4 fixed (sthir) karans
 * Note: Karan 1 = Kimstughna; Karans 2..57 = 8 cycles of 7 movable karans;
 * Karan 58 = Shakuni; Karan 59 = Chatushpada; Karan 60 = Naga.
 */
export const KARANS_HI = [
  'बव', 'बालव', 'कौलव', 'तैतिल', 'गर', 'वणिज', 'विष्टि (भद्रा)',
  'शकुनि', 'चतुष्पाद', 'नाग', 'किंस्तुघ्न'
] as const;

export const KARANS_EN = [
  'Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti (Bhadra)',
  'Shakuni', 'Chatushpada', 'Naga', 'Kimstughna'
] as const;

export const WEEKDAYS_HI = [
  'रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'
] as const;

export const WEEKDAYS_EN = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
] as const;

export const MAAS_HI = [
  'चैत्र', 'वैशाख', 'ज्येष्ठ', 'आषाढ़', 'श्रावण', 'भाद्रपद',
  'आश्विन', 'कार्तिक', 'मार्गशीर्ष', 'पौष', 'माघ', 'फाल्गुन'
] as const;

export const SAURA_MAAS_HI = [
  'मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या',
  'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुंभ', 'मीन'
] as const;

/**
 * 60-year Prabhavadi Samvatsar cycle
 */
export const SAMVATSARS_HI = [
  'प्रभव', 'विभव', 'शुक्ल', 'प्रमोद', 'प्रजापति', 'अंगिरा', 'श्रीमुख', 'भाव', 'युवा', 'धाता',
  'ईश्वर', 'बहुधान्य', 'प्रमाथी', 'विक्रम', 'वृष', 'चित्रभानु', 'स्वभानु', 'तारण', 'पार्थिव', 'व्यय',
  'सर्वजित्', 'सर्वधारी', 'विरोधी', 'विकृति', 'खर', 'नंदन', 'विजय', 'जय', 'मन्मथ', 'दुर्मुख',
  'हेमलम्बी', 'विलम्बी', 'विकारी', 'शार्वरी', 'प्लव', 'शुभकृत्', 'शोभकृत्', 'क्रोधी', 'विश्वावसु', 'पराभव',
  'प्लवंग', 'कीलक', 'सौम्य', 'साधारण', 'विरोधकृत्', 'परिधावी', 'प्रमादी', 'आनन्द', 'राक्षस', 'नल',
  'पिंगल', 'कालयुक्त', 'सिद्धार्थी', 'रौद्र', 'दुर्मति', 'दुन्दुभि', 'रुधिरोद्गारी', 'रक्ताक्ष', 'क्रोधन', 'अक्षय'
] as const;

export const DISHA_SHOOL_HI: readonly string[] = [
  'पश्चिम', 'पूर्व', 'उत्तर', 'उत्तर', 'दक्षिण', 'पश्चिम', 'पूर्व'
];

export const DISHA_SHOOL_PARIHAR_HI: readonly string[] = [
  'दलिया / घी खाकर', 'दर्पण देखकर', 'गुड़ खाकर', 'धनिया खाकर', 'दही खाकर', 'जौ खाकर', 'अदरक / उड़द खाकर'
];

/**
 * Standard 15 Day Muhurtas (traditional names) & Night Muhurtas
 */
export const DAY_MUHURTAS: readonly { nameHi: string; ok: boolean }[] = [
  { nameHi: 'रुद्र', ok: false },
  { nameHi: 'आहि', ok: false },
  { nameHi: 'मित्र', ok: true },
  { nameHi: 'पितृ', ok: false },
  { nameHi: 'वसु', ok: true },
  { nameHi: 'वाराह', ok: true },
  { nameHi: 'विश्वेदेव', ok: true },
  { nameHi: 'अभिजित्', ok: true },
  { nameHi: 'विधाता', ok: true },
  { nameHi: 'पुरुहूत', ok: true },
  { nameHi: 'वाहिनी', ok: false },
  { nameHi: 'नक्तनकरा', ok: false },
  { nameHi: 'वरुण', ok: true },
  { nameHi: 'अर्यमा', ok: true },
  { nameHi: 'भग', ok: false }
];

export const NIGHT_MUHURTAS: readonly { nameHi: string; ok: boolean }[] = [
  { nameHi: 'गिरीश', ok: false },
  { nameHi: 'अजपाद', ok: false },
  { nameHi: 'अहिर्बुध्न्य', ok: true },
  { nameHi: 'पूषा', ok: true },
  { nameHi: 'अश्विनी', ok: true },
  { nameHi: 'यम', ok: false },
  { nameHi: 'अग्नि', ok: false },
  { nameHi: 'विधाता', ok: true },
  { nameHi: 'चण्ड', ok: false },
  { nameHi: 'अदिति', ok: true },
  { nameHi: 'जीव / अमृत', ok: true },
  { nameHi: 'विष्णु', ok: true },
  { nameHi: 'द्युमद्गद्युति', ok: true },
  { nameHi: 'ब्रह्म', ok: true },
  { nameHi: 'समुद्र', ok: true }
];

/**
 * Dusht Muhurta index (1-based within the 15 day muhurtas, per weekday Sun=0..Sat=6)
 */
export const DUSHT_DAY_INDICES: Record<number, number[]> = {
  0: [14],        // Sun
  1: [9, 12],     // Mon
  2: [4],         // Tue (also 7th night muhurta)
  3: [8],         // Wed
  4: [6, 12],     // Thu
  5: [4, 9],      // Fri
  6: [1, 2]       // Sat
};

export const DUSHT_NIGHT_INDICES: Record<number, number[]> = {
  2: [7]          // Tuesday night 7th muhurta
};

/**
 * Kantaka, Yamaghanta, Kulika, Kalavela/Ardhayam (1-based out of 15 day muhurtas, per weekday Sun=0..Sat=6)
 * Traditional North Indian Panchang (DrikPanchang / Suryasiddhanta) mapping
 */
export const KANTAKA_DAY_IDX: Record<number, number> = { 0: 10, 1: 8, 2: 6, 3: 4, 4: 10, 5: 12, 6: 2 };
export const YAMAGHANTA_DAY_IDX: Record<number, number> = { 0: 12, 1: 10, 2: 8, 3: 6, 4: 4, 5: 2, 6: 14 };
export const KULIKA_DAY_IDX: Record<number, number> = { 0: 14, 1: 12, 2: 10, 3: 8, 4: 6, 5: 4, 6: 2 };
export const KALAVELA_DAY_IDX: Record<number, number> = { 0: 2, 1: 14, 2: 12, 3: 10, 4: 8, 5: 6, 6: 4 };

/**
 * Chaldean Hora order: Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon
 * Starting lord at sunrise per weekday (0=Sun..6=Sat):
 */
export const HORA_SEQUENCE = [
  { lordHi: 'शनि', lordEn: 'Saturn', quality: 'bad' as const, purposeHi: 'तेल, लोहा, मशीनरी, नौकरी, न्याय कार्य' },
  { lordHi: 'गुरु', lordEn: 'Jupiter', quality: 'good' as const, purposeHi: 'शिक्षा, विवाह, धर्म, निवेश, आध्यात्मिक कार्य' },
  { lordHi: 'मंगल', lordEn: 'Mars', quality: 'bad' as const, purposeHi: 'साहस, भूमि, निर्माण, शल्य क्रिया, खेल' },
  { lordHi: 'सूर्य', lordEn: 'Sun', quality: 'bad' as const, purposeHi: 'सरकारी कार्य, राजनीति, नेतृत्व, प्रशासन' },
  { lordHi: 'शुक्र', lordEn: 'Venus', quality: 'good' as const, purposeHi: 'विवाह, कला, सौंदर्य, वाहन, वस्त्र, आभूषण' },
  { lordHi: 'बुध', lordEn: 'Mercury', quality: 'good' as const, purposeHi: 'व्यापार, लेखन, संवाद, बैंकिंग, विद्यारंभ' },
  { lordHi: 'चन्द्रमा', lordEn: 'Moon', quality: 'good' as const, purposeHi: 'यात्रा, जल कार्य, कला, मन की शांति, औषधि' }
] as const;

export const WEEKDAY_HORA_START_IDX: readonly number[] = [3, 6, 2, 5, 1, 4, 0];

/**
 * Choghadiya definitions
 */
export const CHOGHADIYA_META: Record<string, { nameHi: string; nameEn: string; quality: 'good' | 'neutral' | 'bad'; meaningHi: string }> = {
  udveg:  { nameHi: 'उद्वेग', nameEn: 'Udveg',  quality: 'bad',     meaningHi: 'अशुभ (सरकारी कार्य हेतु अनुकूल)' },
  chal:   { nameHi: 'चर',     nameEn: 'Chara',  quality: 'neutral', meaningHi: 'शुभ (यात्रा एवं गतिशील कार्य हेतु उत्तम)' },
  labh:   { nameHi: 'लाभ',    nameEn: 'Labha',  quality: 'good',    meaningHi: 'शुभ (व्यापार, शिक्षा एवं धन लाभ हेतु उत्तम)' },
  amrit:  { nameHi: 'अमृत',   nameEn: 'Amrit',  quality: 'good',    meaningHi: 'सर्वोत्तम शुभ (सभी मांगलिक कार्यों हेतु श्रेष्ठ)' },
  kaal:   { nameHi: 'काल',    nameEn: 'Kaala',  quality: 'bad',     meaningHi: 'अशुभ (धन संग्रह व गोपनीय कार्यों को छोड़कर वर्जित)' },
  shubh:  { nameHi: 'शुभ',    nameEn: 'Shubha', quality: 'good',    meaningHi: 'शुभ (विवाह, पूजा एवं धार्मिक कार्यों हेतु श्रेष्ठ)' },
  rog:    { nameHi: 'रोग',    nameEn: 'Roga',   quality: 'bad',     meaningHi: 'अशुभ (नए कार्य वर्जित, विवाद व चिकित्सा से संबंधित)' }
};

export const DAY_CHOGHADIYA_ORDER: readonly string[][] = [
  ['udveg', 'chal', 'labh', 'amrit', 'kaal', 'shubh', 'rog', 'udveg'],   // Sun
  ['amrit', 'kaal', 'shubh', 'rog', 'udveg', 'chal', 'labh', 'amrit'],   // Mon
  ['rog', 'udveg', 'chal', 'labh', 'amrit', 'kaal', 'shubh', 'rog'],     // Tue
  ['labh', 'amrit', 'kaal', 'shubh', 'rog', 'udveg', 'chal', 'labh'],    // Wed
  ['shubh', 'rog', 'udveg', 'chal', 'labh', 'amrit', 'kaal', 'shubh'],   // Thu
  ['chal', 'labh', 'amrit', 'kaal', 'shubh', 'rog', 'udveg', 'chal'],    // Fri
  ['kaal', 'shubh', 'rog', 'udveg', 'chal', 'labh', 'amrit', 'kaal']     // Sat
];

export const NIGHT_CHOGHADIYA_ORDER: readonly string[][] = [
  ['shubh', 'amrit', 'chal', 'rog', 'kaal', 'labh', 'udveg', 'shubh'],   // Sun
  ['chal', 'rog', 'kaal', 'labh', 'udveg', 'shubh', 'amrit', 'chal'],    // Mon
  ['kaal', 'labh', 'udveg', 'shubh', 'amrit', 'chal', 'rog', 'kaal'],    // Tue
  ['udveg', 'shubh', 'amrit', 'chal', 'rog', 'kaal', 'labh', 'udveg'],   // Wed
  ['amrit', 'chal', 'rog', 'kaal', 'labh', 'udveg', 'shubh', 'amrit'],   // Thu
  ['rog', 'kaal', 'labh', 'udveg', 'shubh', 'amrit', 'chal', 'rog'],     // Fri
  ['labh', 'udveg', 'shubh', 'amrit', 'chal', 'rog', 'kaal', 'labh']     // Sat
];

/**
 * Rahu Kaal, Yamaganda, Gulika 8th-part indices (0-based, Sun=0..Sat=6)
 */
export const RAHU_OCTANT: readonly number[] = [7, 1, 6, 4, 5, 3, 2];
export const YAMAGANDA_OCTANT: readonly number[] = [4, 3, 2, 1, 0, 6, 5];
export const GULIKA_OCTANT: readonly number[] = [6, 5, 4, 3, 2, 1, 0];

/**
 * Panchak classification based on the weekday on which Panchak begins (Sun=0..Sat=6)
 */
export const PANCHAK_BY_WEEKDAY: Record<number, { typeHi: string; typeEn: string; severity: 'bad' | 'mixed' | 'good'; descriptionHi: string }> = {
  0: { typeHi: 'रोग पंचक', typeEn: 'Roga Panchak', severity: 'bad', descriptionHi: 'रविवार से प्रारंभ रोग पंचक शारीरिक कष्ट, मानसिक तनाव और शुभ कार्यों में बाधा कारक माना जाता है।' },
  1: { typeHi: 'राज पंचक', typeEn: 'Raja Panchak', severity: 'good', descriptionHi: 'सोमवार से प्रारंभ राज पंचक सरकारी कार्य, संपत्ति व राजनीतिक मामलों में शुभ फलदायी माना जाता है।' },
  2: { typeHi: 'अग्नि पंचक', typeEn: 'Agni Panchak', severity: 'bad', descriptionHi: 'मंगलवार से प्रारंभ अग्नि पंचक में अग्नि से संबंधित कार्य, औजार खरीद व भवन निर्माण की शुरुआत वर्जित है।' },
  3: { typeHi: 'सामान्य पंचक', typeEn: 'General Panchak', severity: 'mixed', descriptionHi: 'बुधवार से प्रारंभ पंचक दोषरहित/सामान्य होता है; पारंपरिक पंचक नियम लागू रहते हैं।' },
  4: { typeHi: 'सामान्य पंचक', typeEn: 'General Panchak', severity: 'mixed', descriptionHi: 'गुरुवार से प्रारंभ पंचक दोषरहित/सामान्य होता है; पारंपरिक पंचक नियम लागू रहते हैं।' },
  5: { typeHi: 'चोर पंचक', typeEn: 'Chora Panchak', severity: 'bad', descriptionHi: 'शुक्रवार से प्रारंभ चोर पंचक में धन हानि व चोरी की आशंका रहती है; यात्रा व लेन-देन में सावधानी रखें।' },
  6: { typeHi: 'मृत्यु पंचक', typeEn: 'Mrityu Panchak', severity: 'bad', descriptionHi: 'शनिवार से प्रारंभ मृत्यु पंचक सबसे कष्टकारी माना जाता है; जोखिम भरे कार्य एवं यात्रा पूर्णतः वर्जित हैं।' }
};

/**
 * Bhadra Vaas based on Moon's sidereal Rashi index (0=Mesha..11=Meena)
 * - Swarga (Heaven): Mesha (0), Vrishabha (1), Mithuna (2), Vrishchika (7) -> Auspicious
 * - Patala (Underworld): Kanya (5), Tula (6), Dhanu (8), Makara (9) -> Auspicious / wealth-giving
 * - Mrityu (Earth): Karka (3), Simha (4), Kumbha (10), Meena (11) -> Inauspicious on Earth
 */
export function getBhadraVaas(moonRashiIndex: number): { vaasHi: string; vaasEn: string; isAuspicious: boolean; noteHi: string } {
  if ([0, 1, 2, 7].includes(moonRashiIndex)) {
    return {
      vaasHi: 'स्वर्ग',
      vaasEn: 'Swarga',
      isAuspicious: true,
      noteHi: 'स्वर्ग वासिनी भद्रा पृथ्वी पर शुभ फलदायी मानी जाती है।'
    };
  }
  if ([5, 6, 8, 9].includes(moonRashiIndex)) {
    return {
      vaasHi: 'पाताल',
      vaasEn: 'Patala',
      isAuspicious: true,
      noteHi: 'पाताल वासिनी भद्रा पृथ्वी पर शुभ व धन लाभप्रद मानी जाती है।'
    };
  }
  return {
    vaasHi: 'मृत्यु',
    vaasEn: 'Mrityu',
    isAuspicious: false,
    noteHi: 'मृत्यु लोक (पृथ्वी) की भद्रा अशुभ है; इस अवधि में सभी शुभ व मांगलिक कार्य वर्जित हैं।'
  };
}
