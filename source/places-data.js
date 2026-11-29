// Places strip copy. Eval'd from app.js (direct) so WEATHER and the hour stops are in scope.
// var so the names land in that script. Keys 1–7 still snap; Shift+1–6 still uses PLACES.
var wxRow = (id) => WEATHER[id].slice(1);
var PLACES = [
  { title: 'Palm Beach', line: 'White sand, leaning palms and the wash running up the shore', swatch: 'linear-gradient(#bfe0ea, #37a9a0 48%, #efe3c4 52%)' },
  { title: 'Cliff Overlook', line: 'High on the bluff, with the cove and its shallows below', swatch: 'linear-gradient(#c9d8e2, #4f9f9c 46%, #2f5a3c 78%)' },
  { title: 'Island From Above', line: 'The whole island, ringed by reef and turquoise water', swatch: 'radial-gradient(circle at 50% 55%, #2f6b3a 0 22%, #e4d6ae 23% 30%, #46bfae 31% 56%, #1d6a94)' },
  { title: 'Lagoon Shallows', line: 'Knee-deep in clear water, with palms along the lagoon shore', swatch: 'linear-gradient(#d3ecee, #58c6b6 50%, #cfe3c4)' },
  { title: 'Offshore', line: 'Out on the swell, the island standing across the water', swatch: 'linear-gradient(#b7cbe4 40%, #2c7a50 41% 47%, #1d6f98 48%, #0f4a70)' },
  { title: 'Coral Garden', line: 'Under the surface, beside a coral head and its school', swatch: 'linear-gradient(#2a8fa2, #1f6f86 55%, #e8b7b0)' }
];
var SPACES = [
  { title: 'Golden Paradise', line: 'Late sun on the sand, the water gone to gold.', swatch: 'linear-gradient(#f6d7a2, #e08a3c 48%, #efe3c4)', hour: ENV_OPEN, wx: 'clear', v: wxRow('clear'), wet: 0, dur: 3.2, spot: 0 },
  { title: 'Tropical Morning', line: 'Soft mist in the hollows and a young sun on the lagoon.', swatch: 'linear-gradient(#f7e7c1, #7ec8c3 52%, #d7ead0)', hour: 8, wx: 'clouds', v: [0.14, 0, 0.38, 0.74, 2.8, 0.18, 0.24, 0.06, 0.3, 0.18], wet: 0.22, dur: 3.0, spot: 3 },
  { title: 'Blue Paradise', line: 'High sun, a clear sky and turquoise shallows.', swatch: 'linear-gradient(#9fd4f2, #1f7eb8 46%, #3ec6b0)', hour: 12, wx: 'clear', v: wxRow('clear'), wet: 0, dur: 2.6, spot: 3 },
  { title: 'Cloud Kingdom', line: 'Towers over the island and a soft light underneath.', swatch: 'linear-gradient(#f4f7fb, #8aa4c4 42%, #4d6d58)', hour: ENV_H0, wx: 'clouds', v: [0.55, 0, 0, 0.5, 6.5, 0.55, 0.7, 0.4, 1.05, 0.35], wet: 0, dur: 3.6, spot: 2 },
  { title: 'Sunset Dream', line: 'The sun in the sea, colour still held in the air.', swatch: 'linear-gradient(#f3a07a, #c45b78 44%, #2a3d6b)', hour: 18.02, wx: 'after', v: wxRow('after'), wet: 0.85, dur: 3.4, spot: 4 },
  { title: 'Tropical Storm', line: 'A dark deck, heavy rain and a sea that stands up.', swatch: 'linear-gradient(#6d7888, #2c3a48 50%, #1a2830)', hour: ENV_H0, wx: 'storm', v: wxRow('storm'), wet: 1, dur: 3.8, spot: 1 },
  { title: 'Moonlit Island', line: 'The moon on the lagoon, the palms gone to silhouette.', swatch: 'linear-gradient(#1b2740, #3d5a7a 48%, #c5d2e4)', hour: 22.5, wx: 'clear', v: [0.05, 0, 0.16, 0.4, 2.0, 0.12, 0.1, 0, 0.1, 0.45], wet: 0.05, dur: 3.6, spot: 0 }
];
