<?php
declare(strict_types=1);

namespace Jyotisham\Engine;

/**
 * Pure Vedic Astronomical Constants & Reference Tables
 * Zero mock or sample Panchang values.
 */
final class Constants
{
    public const RASHI_HI = [
        'मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या',
        'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुंभ', 'मीन',
    ];

    public const RASHI_EN = [
        'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
        'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
    ];

    public const LAGNA_META = [
        ['rashiHi' => 'मेष',     'rashiEn' => 'Aries',       'nature' => 'चर',        'swami' => 'मंगल',    'tatva' => 'अग्नि'],
        ['rashiHi' => 'वृषभ',    'rashiEn' => 'Taurus',      'nature' => 'स्थिर',     'swami' => 'शुक्र',   'tatva' => 'पृथ्वी'],
        ['rashiHi' => 'मिथुन',   'rashiEn' => 'Gemini',      'nature' => 'द्विस्वभाव', 'swami' => 'बुध',     'tatva' => 'वायु'],
        ['rashiHi' => 'कर्क',    'rashiEn' => 'Cancer',      'nature' => 'चर',        'swami' => 'चन्द्रमा', 'tatva' => 'जल'],
        ['rashiHi' => 'सिंह',    'rashiEn' => 'Leo',         'nature' => 'स्थिर',     'swami' => 'सूर्य',   'tatva' => 'अग्नि'],
        ['rashiHi' => 'कन्या',   'rashiEn' => 'Virgo',       'nature' => 'द्विस्वभाव', 'swami' => 'बुध',     'tatva' => 'पृथ्वी'],
        ['rashiHi' => 'तुला',    'rashiEn' => 'Libra',       'nature' => 'चर',        'swami' => 'शुक्र',   'tatva' => 'वायु'],
        ['rashiHi' => 'वृश्चिक', 'rashiEn' => 'Scorpio',     'nature' => 'स्थिर',     'swami' => 'मंगल',    'tatva' => 'जल'],
        ['rashiHi' => 'धनु',     'rashiEn' => 'Sagittarius', 'nature' => 'द्विस्वभाव', 'swami' => 'गुरु',    'tatva' => 'अग्नि'],
        ['rashiHi' => 'मकर',     'rashiEn' => 'Capricorn',   'nature' => 'चर',        'swami' => 'शनि',     'tatva' => 'पृथ्वी'],
        ['rashiHi' => 'कुंभ',    'rashiEn' => 'Aquarius',    'nature' => 'स्थिर',     'swami' => 'शनि',     'tatva' => 'वायु'],
        ['rashiHi' => 'मीन',     'rashiEn' => 'Pisces',      'nature' => 'द्विस्वभाव', 'swami' => 'गुरु',    'tatva' => 'जल'],
    ];

    public const NAKSHATRA_HI = [
        'अश्विनी', 'भरणी', 'कृत्तिका', 'रोहिणी', 'मृगशिरा', 'आर्द्रा', 'पुनर्वसु', 'पुष्य', 'आश्लेषा',
        'मघा', 'पूर्वा फाल्गुनी', 'उत्तरा फाल्गुनी', 'हस्त', 'चित्रा', 'स्वाति', 'विशाखा', 'अनुराधा', 'ज्येष्ठा',
        'मूल', 'पूर्वाषाढ़ा', 'उत्तराषाढ़ा', 'श्रवण', 'धनिष्ठा', 'शतभिषा', 'पूर्वाभाद्रपद', 'उत्तराभाद्रपद', 'रेवती',
    ];

    public const NAKSHATRA_EN = [
        'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha',
        'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
        'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
    ];

    public const NAKSHATRA_LORD_HI = [
        'केतु', 'शुक्र', 'सूर्य', 'चन्द्रमा', 'मंगल', 'राहु', 'गुरु', 'शनि', 'बुध',
        'केतु', 'शुक्र', 'सूर्य', 'चन्द्रमा', 'मंगल', 'राहु', 'गुरु', 'शनि', 'बुध',
        'केतु', 'शुक्र', 'सूर्य', 'चन्द्रमा', 'मंगल', 'राहु', 'गुरु', 'शनि', 'बुध',
    ];

    public const TITHI_HI = [
        'प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पञ्चमी', 'षष्ठी', 'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी', 'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी', 'पूर्णिमा',
        'प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पञ्चमी', 'षष्ठी', 'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी', 'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी', 'अमावस्या',
    ];

    public const TITHI_EN = [
        'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima',
        'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Amavasya',
    ];

    public const YOGA_HI = [
        'विष्कम्भ', 'प्रीति', 'आयुष्मान', 'सौभाग्य', 'शोभन', 'अतिगण्ड', 'सुकर्मा', 'धृति', 'शूल', 'गण्ड',
        'वृद्धि', 'ध्रुव', 'व्याघात', 'हर्षण', 'वज्र', 'सिद्धि', 'व्यतीपात', 'वरीयान', 'परिघ', 'शिव',
        'सिद्ध', 'साध्य', 'शुभ', 'शुक्ल', 'ब्रह्म', 'ऐन्द्र', 'वैधृति',
    ];

    public const YOGA_EN = [
        'Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda', 'Sukarma', 'Dhriti', 'Shula', 'Ganda',
        'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyan', 'Parigha', 'Shiva',
        'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti',
    ];

    public const KARAN_HI = [
        'बव', 'बालव', 'कौलव', 'तैतिल', 'गर', 'वणिज', 'विष्टि (भद्रा)',
        'शकुनि', 'चतुष्पाद', 'नाग', 'किंस्तुघ्न',
    ];

    public const KARAN_EN = [
        'Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti (Bhadra)',
        'Shakuni', 'Chatushpada', 'Naga', 'Kimstughna',
    ];

    public const WEEKDAY_HI = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];
    public const WEEKDAY_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    public const MAAS_HI = [
        'चैत्र', 'वैशाख', 'ज्येष्ठ', 'आषाढ़', 'श्रावण', 'भाद्रपद',
        'आश्विन', 'कार्तिक', 'मार्गशीर्ष', 'पौष', 'माघ', 'फाल्गुन',
    ];

    public const SAMVATSARS_HI = [
        'प्रभव', 'विभव', 'शुक्ल', 'प्रमोद', 'प्रजापति', 'अंगिरा', 'श्रीमुख', 'भाव', 'युवा', 'धाता',
        'ईश्वर', 'बहुधान्य', 'प्रमाथी', 'विक्रम', 'वृष', 'चित्रभानु', 'स्वभानु', 'तारण', 'पार्थिव', 'व्यय',
        'सर्वजित्', 'सर्वधारी', 'विरोधी', 'विकृति', 'खर', 'नंदन', 'विजय', 'जय', 'मन्मथ', 'दुर्मुख',
        'हेमलम्बी', 'विलम्बी', 'विकारी', 'शार्वरी', 'प्लव', 'शुभकृत्', 'शोभकृत्', 'क्रोधी', 'विश्वावसु', 'पराभव',
        'प्लवंग', 'कीलक', 'सौम्य', 'साधारण', 'विरोधकृत्', 'परिधावी', 'प्रमादी', 'आनन्द', 'राक्षस', 'नल',
        'पिंगल', 'कालयुक्त', 'सिद्धार्थी', 'रौद्र', 'दुर्मति', 'दुन्दुभि', 'रुधिरोद्गारी', 'रक्ताक्ष', 'क्रोधन', 'अक्षय',
    ];

    public const DISHA_SHOOL_HI = ['पश्चिम', 'पूर्व', 'उत्तर', 'उत्तर', 'दक्षिण', 'पश्चिम', 'पूर्व'];
    public const DISHA_SHOOL_PARIHAR_HI = [
        'दलिया / घी खाकर', 'दर्पण देखकर', 'गुड़ खाकर', 'धनिया खाकर', 'दही खाकर', 'जौ खाकर', 'अदरक / उड़द खाकर',
    ];

    public const DAY_MUHURTAS = [
        ['nameHi' => 'रुद्र',     'ok' => false],
        ['nameHi' => 'आहि',      'ok' => false],
        ['nameHi' => 'मित्र',     'ok' => true],
        ['nameHi' => 'पितृ',     'ok' => false],
        ['nameHi' => 'वसु',      'ok' => true],
        ['nameHi' => 'वाराह',    'ok' => true],
        ['nameHi' => 'विश्वेदेव', 'ok' => true],
        ['nameHi' => 'अभिजित्',   'ok' => true],
        ['nameHi' => 'विधाता',   'ok' => true],
        ['nameHi' => 'पुरुहूत',   'ok' => true],
        ['nameHi' => 'वाहिनी',   'ok' => false],
        ['nameHi' => 'नक्तनकरा', 'ok' => false],
        ['nameHi' => 'वरुण',     'ok' => true],
        ['nameHi' => 'अर्यमा',   'ok' => true],
        ['nameHi' => 'भग',       'ok' => false],
    ];

    public const NIGHT_MUHURTAS = [
        ['nameHi' => 'गिरीश',      'ok' => false],
        ['nameHi' => 'अजपाद',      'ok' => false],
        ['nameHi' => 'अहिर्बुध्न्य', 'ok' => true],
        ['nameHi' => 'पूषा',       'ok' => true],
        ['nameHi' => 'अश्विनी',    'ok' => true],
        ['nameHi' => 'यम',         'ok' => false],
        ['nameHi' => 'अग्नि',      'ok' => false],
        ['nameHi' => 'विधाता',     'ok' => true],
        ['nameHi' => 'चण्ड',       'ok' => false],
        ['nameHi' => 'अदिति',      'ok' => true],
        ['nameHi' => 'जीव / अमृत', 'ok' => true],
        ['nameHi' => 'विष्णु',     'ok' => true],
        ['nameHi' => 'द्युमद्गद्युति', 'ok' => true],
        ['nameHi' => 'ब्रह्म',     'ok' => true],
        ['nameHi' => 'समुद्र',     'ok' => true],
    ];

    public const RAHU_OCTANT      = [7, 1, 6, 4, 5, 3, 2];
    public const YAMAGANDA_OCTANT = [4, 3, 2, 1, 0, 6, 5];
    public const GULIKA_OCTANT    = [6, 5, 4, 3, 2, 1, 0];

    public const DUSHT_DAY_INDICES = [
        0 => [14], 1 => [9, 12], 2 => [4], 3 => [8], 4 => [6, 12], 5 => [4, 9], 6 => [1, 2],
    ];
    public const DUSHT_NIGHT_INDICES = [2 => [7]];

    public const KANTAKA_DAY_IDX    = [10, 8, 6, 4, 10, 12, 2];
    public const YAMAGHANTA_DAY_IDX = [12, 10, 8, 6, 4, 2, 14];
    public const KULIKA_DAY_IDX     = [14, 12, 10, 8, 6, 4, 2];
    public const KALAVELA_DAY_IDX   = [2, 14, 12, 10, 8, 6, 4];

    public const HORA_SEQUENCE = [
        ['lordHi' => 'शनि',     'lordEn' => 'Saturn',  'quality' => 'bad',  'purposeHi' => 'तेल, लोहा, मशीनरी, नौकरी, न्याय कार्य'],
        ['lordHi' => 'गुरु',    'lordEn' => 'Jupiter', 'quality' => 'good', 'purposeHi' => 'शिक्षा, विवाह, धर्म, निवेश, आध्यात्मिक कार्य'],
        ['lordHi' => 'मंगल',    'lordEn' => 'Mars',    'quality' => 'bad',  'purposeHi' => 'साहस, भूमि, निर्माण, शल्य क्रिया, खेल'],
        ['lordHi' => 'सूर्य',   'lordEn' => 'Sun',     'quality' => 'bad',  'purposeHi' => 'सरकारी कार्य, राजनीति, नेतृत्व, प्रशासन'],
        ['lordHi' => 'शुक्र',   'lordEn' => 'Venus',   'quality' => 'good', 'purposeHi' => 'विवाह, कला, सौंदर्य, वाहन, वस्त्र, आभूषण'],
        ['lordHi' => 'बुध',     'lordEn' => 'Mercury', 'quality' => 'good', 'purposeHi' => 'व्यापार, लेखन, संवाद, बैंकिंग, विद्यारंभ'],
        ['lordHi' => 'चन्द्रमा', 'lordEn' => 'Moon',    'quality' => 'good', 'purposeHi' => 'यात्रा, जल कार्य, कला, मन की शांति, औषधि'],
    ];

    public const WEEKDAY_HORA_START = [3, 6, 2, 5, 1, 4, 0];

    public const CHOGHADIYA_META = [
        'udveg' => ['nameHi' => 'उद्वेग', 'nameEn' => 'Udveg',  'quality' => 'bad',     'meaningHi' => 'अशुभ (सरकारी कार्य हेतु अनुकूल)'],
        'chal'  => ['nameHi' => 'चर',     'nameEn' => 'Chara',  'quality' => 'neutral', 'meaningHi' => 'शुभ (यात्रा एवं गतिशील कार्य हेतु उत्तम)'],
        'labh'  => ['nameHi' => 'लाभ',    'nameEn' => 'Labha',  'quality' => 'good',    'meaningHi' => 'शुभ (व्यापार, शिक्षा एवं धन लाभ हेतु उत्तम)'],
        'amrit' => ['nameHi' => 'अमृत',   'nameEn' => 'Amrit',  'quality' => 'good',    'meaningHi' => 'सर्वोत्तम शुभ (सभी मांगलिक कार्यों हेतु श्रेष्ठ)'],
        'kaal'  => ['nameHi' => 'काल',    'nameEn' => 'Kaala',  'quality' => 'bad',     'meaningHi' => 'अशुभ (धन संग्रह व गोपनीय कार्यों को छोड़कर वर्जित)'],
        'shubh' => ['nameHi' => 'शुभ',    'nameEn' => 'Shubha', 'quality' => 'good',    'meaningHi' => 'शुभ (विवाह, पूजा एवं धार्मिक कार्यों हेतु श्रेष्ठ)'],
        'rog'   => ['nameHi' => 'रोग',    'nameEn' => 'Roga',   'quality' => 'bad',     'meaningHi' => 'अशुभ (नए कार्य वर्जित, विवाद व चिकित्सा से संबंधित)'],
    ];

    public const DAY_CHOGHADIYA_ORDER = [
        ['udveg', 'chal', 'labh', 'amrit', 'kaal', 'shubh', 'rog', 'udveg'],
        ['amrit', 'kaal', 'shubh', 'rog', 'udveg', 'chal', 'labh', 'amrit'],
        ['rog', 'udveg', 'chal', 'labh', 'amrit', 'kaal', 'shubh', 'rog'],
        ['labh', 'amrit', 'kaal', 'shubh', 'rog', 'udveg', 'chal', 'labh'],
        ['shubh', 'rog', 'udveg', 'chal', 'labh', 'amrit', 'kaal', 'shubh'],
        ['chal', 'labh', 'amrit', 'kaal', 'shubh', 'rog', 'udveg', 'chal'],
        ['kaal', 'shubh', 'rog', 'udveg', 'chal', 'labh', 'amrit', 'kaal'],
    ];

    public const NIGHT_CHOGHADIYA_ORDER = [
        ['shubh', 'amrit', 'chal', 'rog', 'kaal', 'labh', 'udveg', 'shubh'],
        ['chal', 'rog', 'kaal', 'labh', 'udveg', 'shubh', 'amrit', 'chal'],
        ['kaal', 'labh', 'udveg', 'shubh', 'amrit', 'chal', 'rog', 'kaal'],
        ['udveg', 'shubh', 'amrit', 'chal', 'rog', 'kaal', 'labh', 'udveg'],
        ['amrit', 'chal', 'rog', 'kaal', 'labh', 'udveg', 'shubh', 'amrit'],
        ['rog', 'kaal', 'labh', 'udveg', 'shubh', 'amrit', 'chal', 'rog'],
        ['labh', 'udveg', 'shubh', 'amrit', 'chal', 'rog', 'kaal', 'labh'],
    ];

    public const PANCHAK_BY_WEEKDAY = [
        0 => ['typeHi' => 'रोग पंचक',     'typeEn' => 'Roga Panchak',    'severity' => 'bad',   'descriptionHi' => 'रविवार से प्रारंभ रोग पंचक शारीरिक कष्ट, मानसिक तनाव और शुभ कार्यों में बाधा कारक माना जाता है।'],
        1 => ['typeHi' => 'राज पंचक',     'typeEn' => 'Raja Panchak',    'severity' => 'good',  'descriptionHi' => 'सोमवार से प्रारंभ राज पंचक सरकारी कार्य, संपत्ति व राजनीतिक मामलों में शुभ फलदायी माना जाता है।'],
        2 => ['typeHi' => 'अग्नि पंचक',   'typeEn' => 'Agni Panchak',    'severity' => 'bad',   'descriptionHi' => 'मंगलवार से प्रारंभ अग्नि पंचक में अग्नि से संबंधित कार्य, औजार खरीद व भवन निर्माण की शुरुआत वर्जित है।'],
        3 => ['typeHi' => 'सामान्य पंचक', 'typeEn' => 'General Panchak', 'severity' => 'mixed', 'descriptionHi' => 'बुधवार से प्रारंभ पंचक सामान्य होता है; पारंपरिक पंचक नियम लागू रहते हैं।'],
        4 => ['typeHi' => 'सामान्य पंचक', 'typeEn' => 'General Panchak', 'severity' => 'mixed', 'descriptionHi' => 'गुरुवार से प्रारंभ पंचक सामान्य होता है; पारंपरिक पंचक नियम लागू रहते हैं।'],
        5 => ['typeHi' => 'चोर पंचक',     'typeEn' => 'Chora Panchak',   'severity' => 'bad',   'descriptionHi' => 'शुक्रवार से प्रारंभ चोर पंचक में धन हानि व चोरी की आशंका रहती है; यात्रा व लेन-देन में सावधानी रखें।'],
        6 => ['typeHi' => 'मृत्यु पंचक',  'typeEn' => 'Mrityu Panchak',  'severity' => 'bad',   'descriptionHi' => 'शनिवार से प्रारंभ मृत्यु पंचक सबसे कष्टकारी माना जाता है; जोखिम भरे कार्य एवं यात्रा पूर्णतः वर्जित हैं।'],
    ];

    public const PLANET_SHORTS = [
        'Sun'     => 'सू',
        'Moon'    => 'चं',
        'Mars'    => 'मं',
        'Mercury' => 'बु',
        'Jupiter' => 'गु',
        'Venus'   => 'शु',
        'Saturn'  => 'श',
        'Rahu'    => 'रा',
        'Ketu'    => 'के',
    ];

    /**
     * @return array{vaasHi:string, vaasEn:string, isAuspicious:bool, noteHi:string}
     */
    public static function getBhadraVaas(int $moonRashiIndex): array
    {
        if (in_array($moonRashiIndex, [0, 1, 2, 7], true)) {
            return [
                'vaasHi'       => 'स्वर्ग',
                'vaasEn'       => 'Swarga',
                'isAuspicious' => true,
                'noteHi'       => 'स्वर्ग वासिनी भद्रा पृथ्वी पर शुभ फलदायी मानी जाती है।',
            ];
        }
        if (in_array($moonRashiIndex, [5, 6, 8, 9], true)) {
            return [
                'vaasHi'       => 'पाताल',
                'vaasEn'       => 'Patala',
                'isAuspicious' => true,
                'noteHi'       => 'पाताल वासिनी भद्रा पृथ्वी पर शुभ व धन लाभप्रद मानी जाती है।',
            ];
        }
        return [
            'vaasHi'       => 'मृत्यु',
            'vaasEn'       => 'Mrityu',
            'isAuspicious' => false,
            'noteHi'       => 'मृत्यु लोक (पृथ्वी) की भद्रा अशुभ है; इस अवधि में सभी शुभ व मांगलिक कार्य वर्जित हैं।',
        ];
    }

    /**
     * @return array{karanIndex:int, isBhadra:bool}
     */
    public static function getKaranFromNumber(int $karanNum1To60): array
    {
        if ($karanNum1To60 === 1) {
            return ['karanIndex' => 10, 'isBhadra' => false]; // Kimstughna
        }
        if ($karanNum1To60 === 58) {
            return ['karanIndex' => 7, 'isBhadra' => false];  // Shakuni
        }
        if ($karanNum1To60 === 59) {
            return ['karanIndex' => 8, 'isBhadra' => false];  // Chatushpada
        }
        if ($karanNum1To60 === 60) {
            return ['karanIndex' => 9, 'isBhadra' => false];  // Naga
        }
        $movableIdx = ($karanNum1To60 - 2) % 7;
        return ['karanIndex' => $movableIdx, 'isBhadra' => ($movableIdx === 6)];
    }
}
