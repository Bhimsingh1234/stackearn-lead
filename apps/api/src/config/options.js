export const industries = ["Real Estate", "Healthcare", "Education"];
export const cities = ["Jaipur","Ajmer","Alwar","Banswara","Baran","Barmer","Bharatpur","Bhilwara","Bikaner","Bundi","Chittorgarh","Churu","Dausa","Dholpur","Dungarpur","Hanumangarh","Jaipur Rural","Jaisalmer","Jalore","Jhalawar","Jhunjhunu","Jodhpur","Karauli","Kota","Nagaur","Pali","Pratapgarh","Rajsamand","Sawai Madhopur","Sikar","Sirohi","Sri Ganganagar","Tonk","Udaipur"];
export const categories = {
  "Real Estate": ["Builder / Developer","Real Estate Agency","Property Consultant","Commercial Property","Residential Projects"],
  "Healthcare": ["Hospital","Multi-specialty Clinic","Dental Clinic","Diagnostic Centre","Eye Hospital","Specialty Clinic"],
  "Education": ["School","College","University","Coaching Institute","Training Institute"]
};
export function optionsPayload() {
  return { industries, cities, categories, defaultCity: "Jaipur", states: ["Rajasthan"] };
}
