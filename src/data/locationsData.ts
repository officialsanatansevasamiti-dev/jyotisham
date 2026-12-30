/**
 * Comprehensive Worldwide Locations Index (Hindi Devanagari + English)
 * Covers Indian districts/sacred cities across all states & UTs plus major global cities.
 */

export interface LocationItem {
  id: string;
  nameHi: string;
  nameEn: string;
  aliases?: string[];
  stateHi: string;
  stateEn: string;
  countryHi: string;
  countryEn: string;
  lat: number;
  lon: number;
  tz: string;
}

export const WORLD_LOCATIONS: LocationItem[] = [
  // Delhi NCR
  { id: 'delhi', nameHi: 'नई दिल्ली', nameEn: 'New Delhi', aliases: ['delhi', 'दिल्ली', 'dilli', 'ncr'], stateHi: 'दिल्ली', stateEn: 'Delhi', countryHi: 'भारत', countryEn: 'India', lat: 28.6139, lon: 77.2090, tz: 'Asia/Kolkata' },
  { id: 'noida', nameHi: 'नोएडा', nameEn: 'Noida', stateHi: 'उत्तर प्रदेश', stateEn: 'Uttar Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 28.5355, lon: 77.3910, tz: 'Asia/Kolkata' },
  { id: 'ghaziabad', nameHi: 'गाजियाबाद', nameEn: 'Ghaziabad', stateHi: 'उत्तर प्रदेश', stateEn: 'Uttar Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 28.6692, lon: 77.4538, tz: 'Asia/Kolkata' },
  { id: 'gurugram', nameHi: 'गुरुग्राम', nameEn: 'Gurugram', aliases: ['gurgaon', 'गुड़गांव'], stateHi: 'हरियाणा', stateEn: 'Haryana', countryHi: 'भारत', countryEn: 'India', lat: 28.4595, lon: 77.0266, tz: 'Asia/Kolkata' },
  { id: 'faridabad', nameHi: 'फरीदाबाद', nameEn: 'Faridabad', stateHi: 'हरियाणा', stateEn: 'Haryana', countryHi: 'भारत', countryEn: 'India', lat: 28.4089, lon: 77.3178, tz: 'Asia/Kolkata' },

  // Madhya Pradesh (incl. Morena, Gwalior, Indore, Ujjain, Bhopal, etc.)
  { id: 'morena', nameHi: 'मुरैना', nameEn: 'Morena', aliases: ['muraina', 'मुरेना'], stateHi: 'मध्य प्रदेश', stateEn: 'Madhya Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 26.5000, lon: 78.0000, tz: 'Asia/Kolkata' },
  { id: 'gwalior', nameHi: 'ग्वालियर', nameEn: 'Gwalior', stateHi: 'मध्य प्रदेश', stateEn: 'Madhya Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 26.2183, lon: 78.1828, tz: 'Asia/Kolkata' },
  { id: 'bhind', nameHi: 'भिंड', nameEn: 'Bhind', stateHi: 'मध्य प्रदेश', stateEn: 'Madhya Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 26.5647, lon: 78.7876, tz: 'Asia/Kolkata' },
  { id: 'sheopur', nameHi: 'श्योपुर', nameEn: 'Sheopur', stateHi: 'मध्य प्रदेश', stateEn: 'Madhya Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 25.6672, lon: 76.6960, tz: 'Asia/Kolkata' },
  { id: 'shivpuri', nameHi: 'शिवपुरी', nameEn: 'Shivpuri', stateHi: 'मध्य प्रदेश', stateEn: 'Madhya Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 25.4232, lon: 77.6615, tz: 'Asia/Kolkata' },
  { id: 'datia', nameHi: 'दतिया', nameEn: 'Datia', stateHi: 'मध्य प्रदेश', stateEn: 'Madhya Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 25.6653, lon: 78.4609, tz: 'Asia/Kolkata' },
  { id: 'bhopal', nameHi: 'भोपाल', nameEn: 'Bhopal', stateHi: 'मध्य प्रदेश', stateEn: 'Madhya Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 23.2599, lon: 77.4126, tz: 'Asia/Kolkata' },
  { id: 'indore', nameHi: 'इंदौर', nameEn: 'Indore', aliases: ['इन्दौर'], stateHi: 'मध्य प्रदेश', stateEn: 'Madhya Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 22.7196, lon: 75.8577, tz: 'Asia/Kolkata' },
  { id: 'ujjain', nameHi: 'उज्जैन', nameEn: 'Ujjain', aliases: ['avantika', 'अवंतिका'], stateHi: 'मध्य प्रदेश', stateEn: 'Madhya Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 23.1793, lon: 75.7849, tz: 'Asia/Kolkata' },
  { id: 'jabalpur', nameHi: 'जबलपुर', nameEn: 'Jabalpur', stateHi: 'मध्य प्रदेश', stateEn: 'Madhya Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 23.1815, lon: 79.9864, tz: 'Asia/Kolkata' },
  { id: 'rewa', nameHi: 'रीवा', nameEn: 'Rewa', stateHi: 'मध्य प्रदेश', stateEn: 'Madhya Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 24.5362, lon: 81.3037, tz: 'Asia/Kolkata' },
  { id: 'satna', nameHi: 'सतना', nameEn: 'Satna', stateHi: 'मध्य प्रदेश', stateEn: 'Madhya Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 24.6005, lon: 80.8322, tz: 'Asia/Kolkata' },
  { id: 'sagar', nameHi: 'सागर', nameEn: 'Sagar', stateHi: 'मध्य प्रदेश', stateEn: 'Madhya Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 23.8388, lon: 78.7378, tz: 'Asia/Kolkata' },
  { id: 'ratlam', nameHi: 'रतलाम', nameEn: 'Ratlam', stateHi: 'मध्य प्रदेश', stateEn: 'Madhya Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 23.3315, lon: 75.0367, tz: 'Asia/Kolkata' },
  { id: 'dewas', nameHi: 'देवास', nameEn: 'Dewas', stateHi: 'मध्य प्रदेश', stateEn: 'Madhya Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 22.9676, lon: 76.0534, tz: 'Asia/Kolkata' },
  { id: 'vidisha', nameHi: 'विदिशा', nameEn: 'Vidisha', stateHi: 'मध्य प्रदेश', stateEn: 'Madhya Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 23.5251, lon: 77.8081, tz: 'Asia/Kolkata' },
  { id: 'chhatarpur', nameHi: 'छतरपुर', nameEn: 'Chhatarpur', aliases: ['bageshwar', 'बागेश्वर'], stateHi: 'मध्य प्रदेश', stateEn: 'Madhya Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 24.9178, lon: 79.5919, tz: 'Asia/Kolkata' },
  { id: 'katni', nameHi: 'कटनी', nameEn: 'Katni', stateHi: 'मध्य प्रदेश', stateEn: 'Madhya Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 23.8343, lon: 80.3894, tz: 'Asia/Kolkata' },
  { id: 'khandwa', nameHi: 'खंडवा', nameEn: 'Khandwa', aliases: ['omkareshwar', 'ओंकारेश्वर'], stateHi: 'मध्य प्रदेश', stateEn: 'Madhya Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 21.8245, lon: 76.3520, tz: 'Asia/Kolkata' },
  { id: 'guna', nameHi: 'गुना', nameEn: 'Guna', stateHi: 'मध्य प्रदेश', stateEn: 'Madhya Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 24.6465, lon: 77.3113, tz: 'Asia/Kolkata' },
  { id: 'chhindwara', nameHi: 'छिंदवाड़ा', nameEn: 'Chhindwara', stateHi: 'मध्य प्रदेश', stateEn: 'Madhya Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 22.0574, lon: 78.9382, tz: 'Asia/Kolkata' },

  // Uttar Pradesh (incl. Kashi, Ayodhya, Prayagraj, Mathura, Vrindavan)
  { id: 'varanasi', nameHi: 'वाराणसी (काशी)', nameEn: 'Varanasi', aliases: ['kashi', 'काशी', 'benares', 'banaras', 'बनारस'], stateHi: 'उत्तर प्रदेश', stateEn: 'Uttar Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 25.3176, lon: 82.9739, tz: 'Asia/Kolkata' },
  { id: 'ayodhya', nameHi: 'अयोध्या', nameEn: 'Ayodhya', aliases: ['faizabad', 'रामजन्मभूमि'], stateHi: 'उत्तर प्रदेश', stateEn: 'Uttar Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 26.7922, lon: 82.1998, tz: 'Asia/Kolkata' },
  { id: 'prayagraj', nameHi: 'प्रयागराज', nameEn: 'Prayagraj', aliases: ['allahabad', 'इलाहाबाद', 'sangam'], stateHi: 'उत्तर प्रदेश', stateEn: 'Uttar Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 25.4358, lon: 81.8463, tz: 'Asia/Kolkata' },
  { id: 'mathura', nameHi: 'मथुरा', nameEn: 'Mathura', aliases: ['vrindavan', 'वृंदावन', 'वृन्दावन'], stateHi: 'उत्तर प्रदेश', stateEn: 'Uttar Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 27.4924, lon: 77.6737, tz: 'Asia/Kolkata' },
  { id: 'lucknow', nameHi: 'लखनऊ', nameEn: 'Lucknow', stateHi: 'उत्तर प्रदेश', stateEn: 'Uttar Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 26.8467, lon: 80.9462, tz: 'Asia/Kolkata' },
  { id: 'agra', nameHi: 'आगरा', nameEn: 'Agra', stateHi: 'उत्तर प्रदेश', stateEn: 'Uttar Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 27.1767, lon: 78.0081, tz: 'Asia/Kolkata' },
  { id: 'kanpur', nameHi: 'कानपुर', nameEn: 'Kanpur', stateHi: 'उत्तर प्रदेश', stateEn: 'Uttar Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 26.4499, lon: 80.3319, tz: 'Asia/Kolkata' },
  { id: 'gorakhpur', nameHi: 'गोरखपुर', nameEn: 'Gorakhpur', stateHi: 'उत्तर प्रदेश', stateEn: 'Uttar Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 26.7606, lon: 83.3732, tz: 'Asia/Kolkata' },
  { id: 'jhansi', nameHi: 'झांसी', nameEn: 'Jhansi', stateHi: 'उत्तर प्रदेश', stateEn: 'Uttar Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 25.4484, lon: 78.5685, tz: 'Asia/Kolkata' },
  { id: 'meerut', nameHi: 'मेरठ', nameEn: 'Meerut', stateHi: 'उत्तर प्रदेश', stateEn: 'Uttar Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 28.9845, lon: 77.7064, tz: 'Asia/Kolkata' },
  { id: 'aligarh', nameHi: 'अलीगढ़', nameEn: 'Aligarh', stateHi: 'उत्तर प्रदेश', stateEn: 'Uttar Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 27.8974, lon: 78.0880, tz: 'Asia/Kolkata' },
  { id: 'bareilly', nameHi: 'बरेली', nameEn: 'Bareilly', stateHi: 'उत्तर प्रदेश', stateEn: 'Uttar Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 28.3670, lon: 79.4304, tz: 'Asia/Kolkata' },
  { id: 'moradabad', nameHi: 'मुरादाबाद', nameEn: 'Moradabad', stateHi: 'उत्तर प्रदेश', stateEn: 'Uttar Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 28.8386, lon: 78.7733, tz: 'Asia/Kolkata' },
  { id: 'saharanpur', nameHi: 'सहारनपुर', nameEn: 'Saharanpur', stateHi: 'उत्तर प्रदेश', stateEn: 'Uttar Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 29.9680, lon: 77.5552, tz: 'Asia/Kolkata' },
  { id: 'chitrakoot', nameHi: 'चित्रकूट', nameEn: 'Chitrakoot', stateHi: 'उत्तर प्रदेश', stateEn: 'Uttar Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 25.1778, lon: 80.8588, tz: 'Asia/Kolkata' },

  // Rajasthan
  { id: 'jaipur', nameHi: 'जयपुर', nameEn: 'Jaipur', stateHi: 'राजस्थान', stateEn: 'Rajasthan', countryHi: 'भारत', countryEn: 'India', lat: 26.9124, lon: 75.7873, tz: 'Asia/Kolkata' },
  { id: 'jodhpur', nameHi: 'जोधपुर', nameEn: 'Jodhpur', stateHi: 'राजस्थान', stateEn: 'Rajasthan', countryHi: 'भारत', countryEn: 'India', lat: 26.2389, lon: 73.0243, tz: 'Asia/Kolkata' },
  { id: 'udaipur', nameHi: 'उदयपुर', nameEn: 'Udaipur', stateHi: 'राजस्थान', stateEn: 'Rajasthan', countryHi: 'भारत', countryEn: 'India', lat: 24.5854, lon: 73.7125, tz: 'Asia/Kolkata' },
  { id: 'kota', nameHi: 'कोटा', nameEn: 'Kota', stateHi: 'राजस्थान', stateEn: 'Rajasthan', countryHi: 'भारत', countryEn: 'India', lat: 25.2138, lon: 75.8648, tz: 'Asia/Kolkata' },
  { id: 'ajmer', nameHi: 'अजमेर', nameEn: 'Ajmer', aliases: ['pushkar', 'पुष्कर'], stateHi: 'राजस्थान', stateEn: 'Rajasthan', countryHi: 'भारत', countryEn: 'India', lat: 26.4499, lon: 74.6399, tz: 'Asia/Kolkata' },
  { id: 'bikaner', nameHi: 'बीकानेर', nameEn: 'Bikaner', stateHi: 'राजस्थान', stateEn: 'Rajasthan', countryHi: 'भारत', countryEn: 'India', lat: 28.0229, lon: 73.3119, tz: 'Asia/Kolkata' },
  { id: 'dholpur', nameHi: 'धौलपुर', nameEn: 'Dholpur', stateHi: 'राजस्थान', stateEn: 'Rajasthan', countryHi: 'भारत', countryEn: 'India', lat: 26.7025, lon: 77.8934, tz: 'Asia/Kolkata' },
  { id: 'bharatpur', nameHi: 'भरतपुर', nameEn: 'Bharatpur', stateHi: 'राजस्थान', stateEn: 'Rajasthan', countryHi: 'भारत', countryEn: 'India', lat: 27.2152, lon: 77.5030, tz: 'Asia/Kolkata' },
  { id: 'alwar', nameHi: 'अलवर', nameEn: 'Alwar', stateHi: 'राजस्थान', stateEn: 'Rajasthan', countryHi: 'भारत', countryEn: 'India', lat: 27.5530, lon: 76.6346, tz: 'Asia/Kolkata' },
  { id: 'jaisalmer', nameHi: 'जैसलमेर', nameEn: 'Jaisalmer', stateHi: 'राजस्थान', stateEn: 'Rajasthan', countryHi: 'भारत', countryEn: 'India', lat: 26.9157, lon: 70.9083, tz: 'Asia/Kolkata' },

  // Uttarakhand, Himachal, J&K, Punjab, Haryana
  { id: 'haridwar', nameHi: 'हरिद्वार', nameEn: 'Haridwar', stateHi: 'उत्तराखंड', stateEn: 'Uttarakhand', countryHi: 'भारत', countryEn: 'India', lat: 29.9457, lon: 78.1642, tz: 'Asia/Kolkata' },
  { id: 'rishikesh', nameHi: 'ऋषिकेश', nameEn: 'Rishikesh', stateHi: 'उत्तराखंड', stateEn: 'Uttarakhand', countryHi: 'भारत', countryEn: 'India', lat: 30.0869, lon: 78.2676, tz: 'Asia/Kolkata' },
  { id: 'dehradun', nameHi: 'देहरादून', nameEn: 'Dehradun', stateHi: 'उत्तराखंड', stateEn: 'Uttarakhand', countryHi: 'भारत', countryEn: 'India', lat: 30.3165, lon: 78.0322, tz: 'Asia/Kolkata' },
  { id: 'kedarnath', nameHi: 'केदारनाथ', nameEn: 'Kedarnath', stateHi: 'उत्तराखंड', stateEn: 'Uttarakhand', countryHi: 'भारत', countryEn: 'India', lat: 30.7346, lon: 79.0669, tz: 'Asia/Kolkata' },
  { id: 'badrinath', nameHi: 'बद्रीनाथ', nameEn: 'Badrinath', stateHi: 'उत्तराखंड', stateEn: 'Uttarakhand', countryHi: 'भारत', countryEn: 'India', lat: 30.7433, lon: 79.4938, tz: 'Asia/Kolkata' },
  { id: 'nainital', nameHi: 'नैनीताल', nameEn: 'Nainital', stateHi: 'उत्तराखंड', stateEn: 'Uttarakhand', countryHi: 'भारत', countryEn: 'India', lat: 29.3919, lon: 79.4542, tz: 'Asia/Kolkata' },
  { id: 'shimla', nameHi: 'शिमला', nameEn: 'Shimla', stateHi: 'हिमाचल प्रदेश', stateEn: 'Himachal Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 31.1048, lon: 77.1734, tz: 'Asia/Kolkata' },
  { id: 'dharamshala', nameHi: 'धर्मशाला', nameEn: 'Dharamshala', stateHi: 'हिमाचल प्रदेश', stateEn: 'Himachal Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 32.2190, lon: 76.3234, tz: 'Asia/Kolkata' },
  { id: 'jammu', nameHi: 'जम्मू', nameEn: 'Jammu', aliases: ['katra', 'वैष्णो देवी'], stateHi: 'जम्मू और कश्मीर', stateEn: 'Jammu & Kashmir', countryHi: 'भारत', countryEn: 'India', lat: 32.7266, lon: 74.8570, tz: 'Asia/Kolkata' },
  { id: 'srinagar', nameHi: 'श्रीनगर', nameEn: 'Srinagar', stateHi: 'जम्मू और कश्मीर', stateEn: 'Jammu & Kashmir', countryHi: 'भारत', countryEn: 'India', lat: 34.0837, lon: 74.7973, tz: 'Asia/Kolkata' },
  { id: 'leh', nameHi: 'लेह', nameEn: 'Leh', stateHi: 'लद्दाख', stateEn: 'Ladakh', countryHi: 'भारत', countryEn: 'India', lat: 34.1526, lon: 77.5771, tz: 'Asia/Kolkata' },
  { id: 'amritsar', nameHi: 'अमृतसर', nameEn: 'Amritsar', stateHi: 'पंजाब', stateEn: 'Punjab', countryHi: 'भारत', countryEn: 'India', lat: 31.6340, lon: 74.8723, tz: 'Asia/Kolkata' },
  { id: 'ludhiana', nameHi: 'लुधियाना', nameEn: 'Ludhiana', stateHi: 'पंजाब', stateEn: 'Punjab', countryHi: 'भारत', countryEn: 'India', lat: 30.9010, lon: 75.8573, tz: 'Asia/Kolkata' },
  { id: 'chandigarh', nameHi: 'चंडीगढ़', nameEn: 'Chandigarh', stateHi: 'चंडीगढ़', stateEn: 'Chandigarh', countryHi: 'भारत', countryEn: 'India', lat: 30.7333, lon: 76.7794, tz: 'Asia/Kolkata' },
  { id: 'kurukshetra', nameHi: 'कुरुक्षेत्र', nameEn: 'Kurukshetra', stateHi: 'हरियाणा', stateEn: 'Haryana', countryHi: 'भारत', countryEn: 'India', lat: 29.9695, lon: 76.8783, tz: 'Asia/Kolkata' },

  // Maharashtra, Gujarat, Goa
  { id: 'mumbai', nameHi: 'मुंबई', nameEn: 'Mumbai', aliases: ['bombay', 'बम्बई'], stateHi: 'महाराष्ट्र', stateEn: 'Maharashtra', countryHi: 'भारत', countryEn: 'India', lat: 19.0760, lon: 72.8777, tz: 'Asia/Kolkata' },
  { id: 'pune', nameHi: 'पुणे', nameEn: 'Pune', stateHi: 'महाराष्ट्र', stateEn: 'Maharashtra', countryHi: 'भारत', countryEn: 'India', lat: 18.5204, lon: 73.8567, tz: 'Asia/Kolkata' },
  { id: 'nagpur', nameHi: 'नागपुर', nameEn: 'Nagpur', stateHi: 'महाराष्ट्र', stateEn: 'Maharashtra', countryHi: 'भारत', countryEn: 'India', lat: 21.1458, lon: 79.0882, tz: 'Asia/Kolkata' },
  { id: 'nashik', nameHi: 'नासिक', nameEn: 'Nashik', aliases: ['trimbakeshwar', 'त्र्यंबकेश्वर'], stateHi: 'महाराष्ट्र', stateEn: 'Maharashtra', countryHi: 'भारत', countryEn: 'India', lat: 19.9975, lon: 73.7898, tz: 'Asia/Kolkata' },
  { id: 'chhatrapati_sambhajinagar', nameHi: 'छत्रपति संभाजीनगर', nameEn: 'Chhatrapati Sambhajinagar', aliases: ['aurangabad', 'औरंगाबाद'], stateHi: 'महाराष्ट्र', stateEn: 'Maharashtra', countryHi: 'भारत', countryEn: 'India', lat: 19.8762, lon: 75.3433, tz: 'Asia/Kolkata' },
  { id: 'shirdi', nameHi: 'शिरडी', nameEn: 'Shirdi', stateHi: 'महाराष्ट्र', stateEn: 'Maharashtra', countryHi: 'भारत', countryEn: 'India', lat: 19.7645, lon: 74.4762, tz: 'Asia/Kolkata' },
  { id: 'kolhapur', nameHi: 'कोल्हापुर', nameEn: 'Kolhapur', stateHi: 'महाराष्ट्र', stateEn: 'Maharashtra', countryHi: 'भारत', countryEn: 'India', lat: 16.7050, lon: 74.2433, tz: 'Asia/Kolkata' },
  { id: 'ahmedabad', nameHi: 'अहमदाबाद', nameEn: 'Ahmedabad', stateHi: 'गुजरात', stateEn: 'Gujarat', countryHi: 'भारत', countryEn: 'India', lat: 23.0225, lon: 72.5714, tz: 'Asia/Kolkata' },
  { id: 'surat', nameHi: 'सूरत', nameEn: 'Surat', stateHi: 'गुजरात', stateEn: 'Gujarat', countryHi: 'भारत', countryEn: 'India', lat: 21.1702, lon: 72.8311, tz: 'Asia/Kolkata' },
  { id: 'vadodara', nameHi: 'वडोदरा', nameEn: 'Vadodara', aliases: ['baroda'], stateHi: 'गुजरात', stateEn: 'Gujarat', countryHi: 'भारत', countryEn: 'India', lat: 22.3072, lon: 73.1812, tz: 'Asia/Kolkata' },
  { id: 'rajkot', nameHi: 'राजकोट', nameEn: 'Rajkot', stateHi: 'गुजरात', stateEn: 'Gujarat', countryHi: 'भारत', countryEn: 'India', lat: 22.3039, lon: 70.8022, tz: 'Asia/Kolkata' },
  { id: 'dwarka', nameHi: 'द्वारका', nameEn: 'Dwarka', stateHi: 'गुजरात', stateEn: 'Gujarat', countryHi: 'भारत', countryEn: 'India', lat: 22.2442, lon: 68.9685, tz: 'Asia/Kolkata' },
  { id: 'somnath', nameHi: 'सोमनाथ', nameEn: 'Somnath', stateHi: 'गुजरात', stateEn: 'Gujarat', countryHi: 'भारत', countryEn: 'India', lat: 20.8880, lon: 70.4012, tz: 'Asia/Kolkata' },
  { id: 'panaji', nameHi: 'पणजी', nameEn: 'Panaji', aliases: ['goa', 'गोवा'], stateHi: 'गोवा', stateEn: 'Goa', countryHi: 'भारत', countryEn: 'India', lat: 15.4909, lon: 73.8278, tz: 'Asia/Kolkata' },

  // Bihar, Jharkhand, Chhattisgarh, West Bengal, Odisha, Northeast
  { id: 'patna', nameHi: 'पटना', nameEn: 'Patna', aliases: ['pataliputra'], stateHi: 'बिहार', stateEn: 'Bihar', countryHi: 'भारत', countryEn: 'India', lat: 25.5941, lon: 85.1376, tz: 'Asia/Kolkata' },
  { id: 'gaya', nameHi: 'गया', nameEn: 'Gaya', aliases: ['bodhgaya', 'बोधगया'], stateHi: 'बिहार', stateEn: 'Bihar', countryHi: 'भारत', countryEn: 'India', lat: 24.7914, lon: 85.0002, tz: 'Asia/Kolkata' },
  { id: 'darbhanga', nameHi: 'दरभंगा', nameEn: 'Darbhanga', aliases: ['mithila', 'मिथिला'], stateHi: 'बिहार', stateEn: 'Bihar', countryHi: 'भारत', countryEn: 'India', lat: 26.1542, lon: 85.8918, tz: 'Asia/Kolkata' },
  { id: 'muzaffarpur', nameHi: 'मुजफ्फरपुर', nameEn: 'Muzaffarpur', stateHi: 'बिहार', stateEn: 'Bihar', countryHi: 'भारत', countryEn: 'India', lat: 26.1209, lon: 85.3647, tz: 'Asia/Kolkata' },
  { id: 'ranchi', nameHi: 'रांची', nameEn: 'Ranchi', stateHi: 'झारखंड', stateEn: 'Jharkhand', countryHi: 'भारत', countryEn: 'India', lat: 23.3441, lon: 85.3096, tz: 'Asia/Kolkata' },
  { id: 'deoghar', nameHi: 'देवघर', nameEn: 'Deoghar', aliases: ['baidyanath', 'वैद्यनाथ'], stateHi: 'झारखंड', stateEn: 'Jharkhand', countryHi: 'भारत', countryEn: 'India', lat: 24.4852, lon: 86.6948, tz: 'Asia/Kolkata' },
  { id: 'jamshedpur', nameHi: 'जमशेदपुर', nameEn: 'Jamshedpur', stateHi: 'झारखंड', stateEn: 'Jharkhand', countryHi: 'भारत', countryEn: 'India', lat: 22.8046, lon: 86.2029, tz: 'Asia/Kolkata' },
  { id: 'raipur', nameHi: 'रायपुर', nameEn: 'Raipur', stateHi: 'छत्तीसगढ़', stateEn: 'Chhattisgarh', countryHi: 'भारत', countryEn: 'India', lat: 21.2514, lon: 81.6296, tz: 'Asia/Kolkata' },
  { id: 'bilaspur', nameHi: 'बिलासपुर', nameEn: 'Bilaspur', stateHi: 'छत्तीसगढ़', stateEn: 'Chhattisgarh', countryHi: 'भारत', countryEn: 'India', lat: 22.0797, lon: 82.1409, tz: 'Asia/Kolkata' },
  { id: 'kolkata', nameHi: 'कोलकाता', nameEn: 'Kolkata', aliases: ['calcutta', 'कलकत्ता'], stateHi: 'पश्चिम बंगाल', stateEn: 'West Bengal', countryHi: 'भारत', countryEn: 'India', lat: 22.5726, lon: 88.3639, tz: 'Asia/Kolkata' },
  { id: 'siliguri', nameHi: 'सिलीगुड़ी', nameEn: 'Siliguri', stateHi: 'पश्चिम बंगाल', stateEn: 'West Bengal', countryHi: 'भारत', countryEn: 'India', lat: 26.7271, lon: 88.3953, tz: 'Asia/Kolkata' },
  { id: 'bhubaneswar', nameHi: 'भुवनेश्वर', nameEn: 'Bhubaneswar', stateHi: 'ओडिशा', stateEn: 'Odisha', countryHi: 'भारत', countryEn: 'India', lat: 20.2961, lon: 85.8245, tz: 'Asia/Kolkata' },
  { id: 'puri', nameHi: 'पुरी', nameEn: 'Puri', aliases: ['jagannath', 'जगन्नाथ'], stateHi: 'ओडिशा', stateEn: 'Odisha', countryHi: 'भारत', countryEn: 'India', lat: 19.8135, lon: 85.8312, tz: 'Asia/Kolkata' },
  { id: 'guwahati', nameHi: 'गुवाहाटी', nameEn: 'Guwahati', aliases: ['kamakhya', 'कामाख्या'], stateHi: 'असम', stateEn: 'Assam', countryHi: 'भारत', countryEn: 'India', lat: 26.1445, lon: 91.7362, tz: 'Asia/Kolkata' },
  { id: 'shillong', nameHi: 'शिलांग', nameEn: 'Shillong', stateHi: 'मेघालय', stateEn: 'Meghalaya', countryHi: 'भारत', countryEn: 'India', lat: 25.5788, lon: 91.8933, tz: 'Asia/Kolkata' },
  { id: 'gangtok', nameHi: 'गंगटोक', nameEn: 'Gangtok', stateHi: 'सिक्किम', stateEn: 'Sikkim', countryHi: 'भारत', countryEn: 'India', lat: 27.3389, lon: 88.6065, tz: 'Asia/Kolkata' },
  { id: 'imphal', nameHi: 'इम्फाल', nameEn: 'Imphal', stateHi: 'मणिपुर', stateEn: 'Manipur', countryHi: 'भारत', countryEn: 'India', lat: 24.8170, lon: 93.9368, tz: 'Asia/Kolkata' },
  { id: 'agartala', nameHi: 'अगरतला', nameEn: 'Agartala', stateHi: 'त्रिपुरा', stateEn: 'Tripura', countryHi: 'भारत', countryEn: 'India', lat: 23.8315, lon: 91.2868, tz: 'Asia/Kolkata' },

  // South India
  { id: 'bengaluru', nameHi: 'बेंगलुरु', nameEn: 'Bengaluru', aliases: ['bangalore', 'बैंगलोर'], stateHi: 'कर्नाटक', stateEn: 'Karnataka', countryHi: 'भारत', countryEn: 'India', lat: 12.9716, lon: 77.5946, tz: 'Asia/Kolkata' },
  { id: 'mysuru', nameHi: 'मैसूरु', nameEn: 'Mysuru', aliases: ['mysore', 'मैसूर'], stateHi: 'कर्नाटक', stateEn: 'Karnataka', countryHi: 'भारत', countryEn: 'India', lat: 12.2958, lon: 76.6394, tz: 'Asia/Kolkata' },
  { id: 'mangaluru', nameHi: 'मंगलुरु', nameEn: 'Mangaluru', aliases: ['mangalore'], stateHi: 'कर्नाटक', stateEn: 'Karnataka', countryHi: 'भारत', countryEn: 'India', lat: 12.9141, lon: 74.8560, tz: 'Asia/Kolkata' },
  { id: 'udupi', nameHi: 'उडुपी', nameEn: 'Udupi', stateHi: 'कर्नाटक', stateEn: 'Karnataka', countryHi: 'भारत', countryEn: 'India', lat: 13.3409, lon: 74.7421, tz: 'Asia/Kolkata' },
  { id: 'hyderabad', nameHi: 'हैदराबाद', nameEn: 'Hyderabad', stateHi: 'तेलंगाना', stateEn: 'Telangana', countryHi: 'भारत', countryEn: 'India', lat: 17.3850, lon: 78.4867, tz: 'Asia/Kolkata' },
  { id: 'tirupati', nameHi: 'तिरुपति', nameEn: 'Tirupati', stateHi: 'आंध्र प्रदेश', stateEn: 'Andhra Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 13.6288, lon: 79.4192, tz: 'Asia/Kolkata' },
  { id: 'visakhapatnam', nameHi: 'विशाखापत्तनम', nameEn: 'Visakhapatnam', aliases: ['vizag'], stateHi: 'आंध्र प्रदेश', stateEn: 'Andhra Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 17.6868, lon: 83.2185, tz: 'Asia/Kolkata' },
  { id: 'vijayawada', nameHi: 'विजयवाड़ा', nameEn: 'Vijayawada', stateHi: 'आंध्र प्रदेश', stateEn: 'Andhra Pradesh', countryHi: 'भारत', countryEn: 'India', lat: 16.5062, lon: 80.6480, tz: 'Asia/Kolkata' },
  { id: 'chennai', nameHi: 'चेन्नई', nameEn: 'Chennai', aliases: ['madras', 'मद्रास'], stateHi: 'तमिलनाडु', stateEn: 'Tamil Nadu', countryHi: 'भारत', countryEn: 'India', lat: 13.0827, lon: 80.2707, tz: 'Asia/Kolkata' },
  { id: 'madurai', nameHi: 'मदुरै', nameEn: 'Madurai', stateHi: 'तमिलनाडु', stateEn: 'Tamil Nadu', countryHi: 'भारत', countryEn: 'India', lat: 9.9252, lon: 78.1198, tz: 'Asia/Kolkata' },
  { id: 'rameswaram', nameHi: 'रामेश्वरम', nameEn: 'Rameswaram', stateHi: 'तमिलनाडु', stateEn: 'Tamil Nadu', countryHi: 'भारत', countryEn: 'India', lat: 9.2876, lon: 79.3129, tz: 'Asia/Kolkata' },
  { id: 'kanchipuram', nameHi: 'कांचीपुरम', nameEn: 'Kanchipuram', stateHi: 'तमिलनाडु', stateEn: 'Tamil Nadu', countryHi: 'भारत', countryEn: 'India', lat: 12.8342, lon: 79.7036, tz: 'Asia/Kolkata' },
  { id: 'coimbatore', nameHi: 'कोयंबटूर', nameEn: 'Coimbatore', stateHi: 'तमिलनाडु', stateEn: 'Tamil Nadu', countryHi: 'भारत', countryEn: 'India', lat: 11.0168, lon: 76.9558, tz: 'Asia/Kolkata' },
  { id: 'kochi', nameHi: 'कोच्चि', nameEn: 'Kochi', aliases: ['cochin'], stateHi: 'केरल', stateEn: 'Kerala', countryHi: 'भारत', countryEn: 'India', lat: 9.9312, lon: 76.2673, tz: 'Asia/Kolkata' },
  { id: 'thiruvananthapuram', nameHi: 'तिरुवनंतपुरम', nameEn: 'Thiruvananthapuram', aliases: ['trivandrum'], stateHi: 'केरल', stateEn: 'Kerala', countryHi: 'भारत', countryEn: 'India', lat: 8.5241, lon: 76.9366, tz: 'Asia/Kolkata' },
  { id: 'puducherry', nameHi: 'पुदुचेरी', nameEn: 'Puducherry', aliases: ['pondicherry'], stateHi: 'पुदुचेरी', stateEn: 'Puducherry', countryHi: 'भारत', countryEn: 'India', lat: 11.9416, lon: 79.8083, tz: 'Asia/Kolkata' },

  // South Asia (Nepal, Sri Lanka, Bangladesh, etc.)
  { id: 'kathmandu', nameHi: 'काठमांडू', nameEn: 'Kathmandu', aliases: ['pashupatinath'], stateHi: 'बागमती', stateEn: 'Bagmati', countryHi: 'नेपाल', countryEn: 'Nepal', lat: 27.7172, lon: 85.3240, tz: 'Asia/Kathmandu' },
  { id: 'janakpur', nameHi: 'जनकपुर', nameEn: 'Janakpur', stateHi: 'मधेश', stateEn: 'Madhesh', countryHi: 'नेपाल', countryEn: 'Nepal', lat: 26.7288, lon: 85.9263, tz: 'Asia/Kathmandu' },
  { id: 'colombo', nameHi: 'कोलंबो', nameEn: 'Colombo', stateHi: 'वेस्टर्न', stateEn: 'Western', countryHi: 'श्रीलंका', countryEn: 'Sri Lanka', lat: 6.9271, lon: 79.8612, tz: 'Asia/Colombo' },
  { id: 'dhaka', nameHi: 'ढाका', nameEn: 'Dhaka', stateHi: 'ढाका', stateEn: 'Dhaka', countryHi: 'बांग्लादेश', countryEn: 'Bangladesh', lat: 23.8103, lon: 90.4125, tz: 'Asia/Dhaka' },
  { id: 'thimphu', nameHi: 'थिम्पू', nameEn: 'Thimphu', stateHi: 'थिम्पू', stateEn: 'Thimphu', countryHi: 'भूटान', countryEn: 'Bhutan', lat: 27.4728, lon: 89.6390, tz: 'Asia/Thimphu' },

  // North America
  { id: 'new_york', nameHi: 'न्यूयॉर्क', nameEn: 'New York', aliases: ['nyc', 'न्यू यॉर्क'], stateHi: 'न्यूयॉर्क', stateEn: 'New York', countryHi: 'संयुक्त राज्य अमेरिका', countryEn: 'United States', lat: 40.7128, lon: -74.0060, tz: 'America/New_York' },
  { id: 'los_angeles', nameHi: 'लॉस एंजेलिस', nameEn: 'Los Angeles', aliases: ['la'], stateHi: 'कैलिफोर्निया', stateEn: 'California', countryHi: 'संयुक्त राज्य अमेरिका', countryEn: 'United States', lat: 34.0522, lon: -118.2437, tz: 'America/Los_Angeles' },
  { id: 'chicago', nameHi: 'शिकागो', nameEn: 'Chicago', stateHi: 'इलिनॉय', stateEn: 'Illinois', countryHi: 'संयुक्त राज्य अमेरिका', countryEn: 'United States', lat: 41.8781, lon: -87.6298, tz: 'America/Chicago' },
  { id: 'houston', nameHi: 'ह्यूस्टन', nameEn: 'Houston', stateHi: 'टेक्सास', stateEn: 'Texas', countryHi: 'संयुक्त राज्य अमेरिका', countryEn: 'United States', lat: 29.7604, lon: -95.3698, tz: 'America/Chicago' },
  { id: 'dallas', nameHi: 'डलास', nameEn: 'Dallas', stateHi: 'टेक्सास', stateEn: 'Texas', countryHi: 'संयुक्त राज्य अमेरिका', countryEn: 'United States', lat: 32.7767, lon: -96.7970, tz: 'America/Chicago' },
  { id: 'san_francisco', nameHi: 'सैन फ्रांसिस्को', nameEn: 'San Francisco', aliases: ['bay area', 'sf'], stateHi: 'कैलिफोर्निया', stateEn: 'California', countryHi: 'संयुक्त राज्य अमेरिका', countryEn: 'United States', lat: 37.7749, lon: -122.4194, tz: 'America/Los_Angeles' },
  { id: 'seattle', nameHi: 'सिएटल', nameEn: 'Seattle', stateHi: 'वाशिंगटन', stateEn: 'Washington', countryHi: 'संयुक्त राज्य अमेरिका', countryEn: 'United States', lat: 47.6062, lon: -122.3321, tz: 'America/Los_Angeles' },
  { id: 'atlanta', nameHi: 'अटलांटा', nameEn: 'Atlanta', stateHi: 'जॉर्जिया', stateEn: 'Georgia', countryHi: 'संयुक्त राज्य अमेरिका', countryEn: 'United States', lat: 33.7490, lon: -84.3880, tz: 'America/New_York' },
  { id: 'miami', nameHi: 'मियामी', nameEn: 'Miami', stateHi: 'फ्लोरिडा', stateEn: 'Florida', countryHi: 'संयुक्त राज्य अमेरिका', countryEn: 'United States', lat: 25.7617, lon: -80.1918, tz: 'America/New_York' },
  { id: 'boston', nameHi: 'बोस्टन', nameEn: 'Boston', stateHi: 'मैसाचुसेट्स', stateEn: 'Massachusetts', countryHi: 'संयुक्त राज्य अमेरिका', countryEn: 'United States', lat: 42.3601, lon: -71.0589, tz: 'America/New_York' },
  { id: 'toronto', nameHi: 'टोरंटो', nameEn: 'Toronto', stateHi: 'ओन्टारियो', stateEn: 'Ontario', countryHi: 'कनाडा', countryEn: 'Canada', lat: 43.6532, lon: -79.3832, tz: 'America/Toronto' },
  { id: 'vancouver', nameHi: 'वैंकूवर', nameEn: 'Vancouver', stateHi: 'ब्रिटिश कोलंबिया', stateEn: 'British Columbia', countryHi: 'कनाडा', countryEn: 'Canada', lat: 49.2827, lon: -123.1207, tz: 'America/Vancouver' },
  { id: 'mexico_city', nameHi: 'मेक्सिको सिटी', nameEn: 'Mexico City', stateHi: 'मेक्सिको', stateEn: 'Mexico City', countryHi: 'मेक्सिको', countryEn: 'Mexico', lat: 19.4326, lon: -99.1332, tz: 'America/Mexico_City' },

  // Europe
  { id: 'london', nameHi: 'लंदन', nameEn: 'London', aliases: ['uk'], stateHi: 'इंग्लैंड', stateEn: 'England', countryHi: 'यूनाइटेड किंगडम', countryEn: 'United Kingdom', lat: 51.5074, lon: -0.1278, tz: 'Europe/London' },
  { id: 'birmingham', nameHi: 'बर्मिंघम', nameEn: 'Birmingham', stateHi: 'इंग्लैंड', stateEn: 'England', countryHi: 'यूनाइटेड किंगडम', countryEn: 'United Kingdom', lat: 52.4862, lon: -1.8904, tz: 'Europe/London' },
  { id: 'paris', nameHi: 'पेरिस', nameEn: 'Paris', stateHi: 'इल-द-फ्रांस', stateEn: 'Ile-de-France', countryHi: 'फ्रांस', countryEn: 'France', lat: 48.8566, lon: 2.3522, tz: 'Europe/Paris' },
  { id: 'berlin', nameHi: 'बर्लिन', nameEn: 'Berlin', stateHi: 'बर्लिन', stateEn: 'Berlin', countryHi: 'जर्मनी', countryEn: 'Germany', lat: 52.5200, lon: 13.4050, tz: 'Europe/Berlin' },
  { id: 'frankfurt', nameHi: 'फ्रैंकफर्ट', nameEn: 'Frankfurt', stateHi: 'हेस्से', stateEn: 'Hesse', countryHi: 'जर्मनी', countryEn: 'Germany', lat: 50.1109, lon: 8.6821, tz: 'Europe/Berlin' },
  { id: 'amsterdam', nameHi: 'एम्स्टर्डम', nameEn: 'Amsterdam', stateHi: 'नॉर्थ हॉलैंड', stateEn: 'North Holland', countryHi: 'नीदरलैंड', countryEn: 'Netherlands', lat: 52.3676, lon: 4.9041, tz: 'Europe/Amsterdam' },
  { id: 'zurich', nameHi: 'ज्यूरिख', nameEn: 'Zurich', stateHi: 'ज्यूरिख', stateEn: 'Zurich', countryHi: 'स्विट्जरलैंड', countryEn: 'Switzerland', lat: 47.3769, lon: 8.5417, tz: 'Europe/Zurich' },
  { id: 'rome', nameHi: 'रोम', nameEn: 'Rome', stateHi: 'लाज़ियो', stateEn: 'Lazio', countryHi: 'इटली', countryEn: 'Italy', lat: 41.9028, lon: 12.4964, tz: 'Europe/Rome' },
  { id: 'madrid', nameHi: 'मैड्रिड', nameEn: 'Madrid', stateHi: 'मैड्रिड', stateEn: 'Madrid', countryHi: 'स्पेन', countryEn: 'Spain', lat: 40.4168, lon: -3.7038, tz: 'Europe/Madrid' },
  { id: 'moscow', nameHi: 'मॉस्को', nameEn: 'Moscow', stateHi: 'मॉस्को', stateEn: 'Moscow', countryHi: 'रूस', countryEn: 'Russia', lat: 55.7558, lon: 37.6173, tz: 'Europe/Moscow' },

  // Middle East, Asia-Pacific, Oceania, Africa, South America
  { id: 'dubai', nameHi: 'दुबई', nameEn: 'Dubai', stateHi: 'दुबई', stateEn: 'Dubai', countryHi: 'संयुक्त अरब अमीरात', countryEn: 'United Arab Emirates', lat: 25.2048, lon: 55.2708, tz: 'Asia/Dubai' },
  { id: 'abu_dhabi', nameHi: 'अबू धाबी', nameEn: 'Abu Dhabi', stateHi: 'अबू धाबी', stateEn: 'Abu Dhabi', countryHi: 'संयुक्त अरब अमीरात', countryEn: 'United Arab Emirates', lat: 24.4539, lon: 54.3773, tz: 'Asia/Dubai' },
  { id: 'doha', nameHi: 'दोहा', nameEn: 'Doha', stateHi: 'दोहा', stateEn: 'Doha', countryHi: 'कतर', countryEn: 'Qatar', lat: 25.2854, lon: 51.5310, tz: 'Asia/Qatar' },
  { id: 'muscat', nameHi: 'मस्कट', nameEn: 'Muscat', stateHi: 'मस्कट', stateEn: 'Muscat', countryHi: 'ओमान', countryEn: 'Oman', lat: 23.5880, lon: 58.3829, tz: 'Asia/Muscat' },
  { id: 'singapore', nameHi: 'सिंगापुर', nameEn: 'Singapore', stateHi: 'सिंगापुर', stateEn: 'Singapore', countryHi: 'सिंगापुर', countryEn: 'Singapore', lat: 1.3521, lon: 103.8198, tz: 'Asia/Singapore' },
  { id: 'kuala_lumpur', nameHi: 'कुआलालंपुर', nameEn: 'Kuala Lumpur', stateHi: 'कुआलालंपुर', stateEn: 'Kuala Lumpur', countryHi: 'मलेशिया', countryEn: 'Malaysia', lat: 3.1390, lon: 101.6869, tz: 'Asia/Kuala_Lumpur' },
  { id: 'bangkok', nameHi: 'बैंकॉक', nameEn: 'Bangkok', stateHi: 'बैंकॉक', stateEn: 'Bangkok', countryHi: 'थाईलैंड', countryEn: 'Thailand', lat: 13.7563, lon: 100.5018, tz: 'Asia/Bangkok' },
  { id: 'bali', nameHi: 'बाली (देनपसार)', nameEn: 'Bali', aliases: ['denpasar'], stateHi: 'बाली', stateEn: 'Bali', countryHi: 'इंडोनेशिया', countryEn: 'Indonesia', lat: -8.6705, lon: 115.2126, tz: 'Asia/Makassar' },
  { id: 'hong_kong', nameHi: 'हांगकांग', nameEn: 'Hong Kong', stateHi: 'हांगकांग', stateEn: 'Hong Kong', countryHi: 'चीन', countryEn: 'China', lat: 22.3193, lon: 114.1694, tz: 'Asia/Hong_Kong' },
  { id: 'tokyo', nameHi: 'टोक्यो', nameEn: 'Tokyo', stateHi: 'टोक्यो', stateEn: 'Tokyo', countryHi: 'जापान', countryEn: 'Japan', lat: 35.6762, lon: 139.6503, tz: 'Asia/Tokyo' },
  { id: 'sydney', nameHi: 'सिडनी', nameEn: 'Sydney', stateHi: 'न्यू साउथ वेल्स', stateEn: 'New South Wales', countryHi: 'ऑस्ट्रेलिया', countryEn: 'Australia', lat: -33.8688, lon: 151.2093, tz: 'Australia/Sydney' },
  { id: 'melbourne', nameHi: 'मेलबर्न', nameEn: 'Melbourne', stateHi: 'विक्टोरिया', stateEn: 'Victoria', countryHi: 'ऑस्ट्रेलिया', countryEn: 'Australia', lat: -37.8136, lon: 144.9631, tz: 'Australia/Melbourne' },
  { id: 'auckland', nameHi: 'ऑकलैंड', nameEn: 'Auckland', stateHi: 'ऑकलैंड', stateEn: 'Auckland', countryHi: 'न्यूजीलैंड', countryEn: 'New Zealand', lat: -36.8485, lon: 174.7633, tz: 'Pacific/Auckland' },
  { id: 'suva', nameHi: 'सुवा', nameEn: 'Suva', stateHi: 'सेंट्रल', stateEn: 'Central', countryHi: 'फिजी', countryEn: 'Fiji', lat: -18.1248, lon: 178.4501, tz: 'Pacific/Fiji' },
  { id: 'port_louis', nameHi: 'पोर्ट लुइस', nameEn: 'Port Louis', aliases: ['mauritius', 'मॉरीशस'], stateHi: 'पोर्ट लुइस', stateEn: 'Port Louis', countryHi: 'मॉरीशस', countryEn: 'Mauritius', lat: -20.1609, lon: 57.5012, tz: 'Indian/Mauritius' },
  { id: 'nairobi', nameHi: 'नैरोबी', nameEn: 'Nairobi', stateHi: 'नैरोबी', stateEn: 'Nairobi', countryHi: 'केन्या', countryEn: 'Kenya', lat: -1.2921, lon: 36.8219, tz: 'Africa/Nairobi' },
  { id: 'johannesburg', nameHi: 'जोहान्सबर्ग', nameEn: 'Johannesburg', stateHi: 'गौटेंग', stateEn: 'Gauteng', countryHi: 'दक्षिण अफ्रीका', countryEn: 'South Africa', lat: -26.2041, lon: 28.0473, tz: 'Africa/Johannesburg' },
  { id: 'sao_paulo', nameHi: 'साओ पाओलो', nameEn: 'Sao Paulo', stateHi: 'साओ पाओलो', stateEn: 'Sao Paulo', countryHi: 'ब्राजील', countryEn: 'Brazil', lat: -23.5505, lon: -46.6333, tz: 'America/Sao_Paulo' },
  { id: 'georgetown', nameHi: 'जॉर्जटाउन', nameEn: 'Georgetown', aliases: ['guyana'], stateHi: 'डेमेरा', stateEn: 'Demerara', countryHi: 'गुयाना', countryEn: 'Guyana', lat: 6.8013, lon: -58.1551, tz: 'America/Guyana' }
];
