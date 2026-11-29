// ===== DEMONSTRATION DATA ONLY =====
const MOCK = {
  source: "DEMO DATA (placeholder for Copernicus)",
  updated: "Demo – not a real timestamp",
  counties: {
    Cork:[51.9,-8.5,62,0.58,31],Kerry:[52.1,-9.6,70,0.62,36],Limerick:[52.6,-8.6,60,0.55,29],
    Tipperary:[52.5,-7.9,57,0.52,27],Wexford:[52.3,-6.5,55,0.5,24],Kilkenny:[52.6,-7.3,56,0.51,26],
    Meath:[53.6,-6.6,58,0.54,30],Dublin:[53.35,-6.26,38,0.4,22],Galway:[53.3,-9.0,66,0.6,38],
    Mayo:[53.9,-9.4,68,0.63,40],Donegal:[54.9,-8.1,64,0.6,39],Cavan:[54.0,-7.4,60,0.56,34]
  },
  crops:["Wheat","Barley","Oats","Potatoes","Maize","Grassland","Other"],
  livestock:["Dairy cattle","Beef cattle","Sheep","Pigs","Poultry","None"],
  // Placeholder weights for the mock calculator ONLY. They are NOT scientific thresholds.
  mockWeights:{Wheat:1,Barley:.9,Oats:.8,Potatoes:1.2,Maize:1.1,Grassland:.9,Other:1,
    "Dairy cattle":1.3,"Beef cattle":1,Sheep:.8,Pigs:1.4,Poultry:1.5,None:0},
  predictions:[
    {id:"land",title:"Land",severity:"Moderate",score:55,what:"Faster soil moisture loss, patchy vegetation stress and a risk of long-term degradation on thin soils.",why:"Higher temperatures increase evaporation while dry spells reduce replenishment.",inputs:["Soil moisture","Soil index","Vegetation cover"],vulnerable:"Free-draining and thin soils, exposed hillsides."},
    {id:"crops",title:"Crops",severity:"High",score:72,what:"Heat stress, slower growth, possible yield reduction and higher irrigation demand.",why:"Heat during sensitive growth stages and low soil water limit plant growth.",inputs:["Soil moisture","Vegetation cover","Regional temperature"],vulnerable:"Potatoes, maize and spring-sown cereals in dry regions."},
    {id:"livestock",title:"Livestock",severity:"High",score:68,what:"Heat stress, higher water needs, welfare risks and less comfortable grazing.",why:"Animals struggle to lose heat when temperature, humidity and exposure are high.",inputs:["Regional temperature","Vegetation cover (shade/forage)"],vulnerable:"Dairy cattle, pigs and poultry, especially without shade."},
    {id:"wildlife",title:"Wildlife & biodiversity",severity:"Moderate",score:48,what:"Habitat disruption, less water and food, shifting vegetation and wider biodiversity effects.",why:"Drying ponds, streams and vegetation change where species find food and shelter.",inputs:["Vegetation cover","Soil moisture"],vulnerable:"Wetland margins, hedgerows, small watercourses."}
  ],
  trend:{labels:["Week 1","Week 2","Week 3","Week 4","Week 5","Week 6"],measured:[62,60,57,null,null,null],modelled:[null,null,57,50,44,40]},
  recommendations:{
    before:[
      ["Check soil moisture","Know your starting point.","Soil moisture sensors"],
      ["Prepare irrigation","Make sure water can reach crops quickly.","Irrigation system, portable pump"],
      ["Inspect water storage","Avoid running short mid-heatwave.","Water storage tanks"],
      ["Identify vulnerable crops","Prioritise protection where risk is highest.","Field map, crop protection"],
      ["Prepare livestock shade","Give animals a cooler place to rest.","Shade structures"],
      ["Check drinking water","Heat sharply raises water demand.","Water troughs, pipes"]],
    during:[
      ["Provide shade and clean water","Reduces heat stress.","Shade, troughs"],
      ["Monitor animal welfare","Spot distress early.","Temperature sensors"],
      ["Adjust grazing schedules","Graze in cooler parts of the day.","Fencing, mobile water"],
      ["Monitor soil moisture","Time irrigation well.","Soil moisture sensors"],
      ["Manage irrigation","Use water efficiently.","Irrigation controls"],
      ["Protect vulnerable crops","Limit heat damage.","Crop protection equipment"]],
    after:[
      ["Inspect crop damage","Record losses and recovery needs.","Notebook, camera"],
      ["Assess soil condition","Spot cracking, compaction or erosion.","Soil sampling kit"],
      ["Monitor vegetation recovery","Track regrowth.","Satellite dashboard"],
      ["Check livestock health","Catch delayed effects.","Vet support"],
      ["Review water availability","Plan for the next dry spell.","Storage tanks, flow meter"],
      ["Plan land recovery","Reseeding, rest periods, soil care.","Seed, machinery"]]
  },
  equipment:[
    ["Soil moisture sensors","Measure water in soil","Irrigating too late/early",250],
    ["Irrigation systems","Deliver water to crops","Crop water shortage",4000],
    ["Water storage tanks","Store reserve water","Supply shortage",2000],
    ["Water troughs","Drinking water for animals","Livestock dehydration",600],
    ["Portable water pumps","Move water where needed","Remote fields without water",900],
    ["Livestock shade structures","Reduce heat load","Animal heat stress",3000],
    ["Temperature sensors","Track on-farm heat","Late warning",150],
    ["Weather stations","Local weather data","Regional data not local",700],
    ["Crop protection equipment","Shade nets, mulching tools","Crop heat damage",1200]
  ],
  finance:{cropLoss:[12000,4000],livestockCost:[8000,3000],irrigation:[1500,2500],recovery:[5000,1500],equipment:6500},
  // Placeholder calculator – replace with backend response later.
  mockSensitivity(type,amount,ref,proj){
    const diff=proj-ref, w=this.mockWeights[type]??1;
    const score=Math.max(0,Math.min(100,Math.round(diff*3*w)));
    const level=score>66?"High":score>33?"Moderate":"Low";
    return {type,amount,diff,score,level,note:"MOCK estimate – not a validated prediction."};
  }
};

// ===== RISK DEMO DATA (placeholder – replace with backend model) =====
// Scenario numbers and the 40% maximum reduction are invented demo values, NOT validated science.
MOCK.scenarios = {"Moderate heatwave (+2°C)":10, "Severe heatwave (+4°C)":22, "Extreme heatwave (+6°C)":35};
MOCK.mockRisk = function (county, scenario) {
  const c = this.counties[county];
  const score = Math.max(0, Math.min(100, Math.round(100 - c[4] * 2 + this.scenarios[scenario] - 15)));
  const ramp = [.4, .6, .8, 1, .9, .7];
  return {county, scenario, score, tier: score < 35 ? "Low" : score < 60 ? "Moderate" : "High",
    timeline: this.trend.labels.map((l, i) => ({label: l, likelihood: Math.round(score * ramp[i])})),
    maxReduction: 40, note: "MOCK risk score – not a validated prediction."};
};

// Example of the detailed Copernicus view (DEMO numbers, not real measurements).
MOCK.detail = {labels:["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],
  vegetation:[42,45,52,60,68,74,76,72,64,55,47,43], soilIndex:[48,50,53,55,54,52,50,49,50,51,50,49],
  soilMoisture:[38,37,34,31,27,24,22,25,30,34,37,38], grid:Array.from({length:72}, (_, i) => 20 + ((i * 37) % 70))};


// ===== HISTORY AND FORECAST DEMO DATA (not real records or real weather) =====
MOCK.history = function (county) {
  const c = this.counties[county], off = [0, -4, 2, -2, 1];
  return {years: [2021, 2022, 2023, 2024, 2025], soilMoisture: off.map(o => c[4] + o), hottest: [24, 29, 26, 27, 25]};
};
MOCK.forecast = function (county) {
  return {maxTemp: [24, 26, 29, 31, 30, 27, 24], rain: [10, 5, 0, 0, 5, 20, 40]};
};
