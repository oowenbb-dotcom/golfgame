import { buildHole } from './hole.js';

/**
 * Blueprint helper: name, par, length, shape, bunkers, water, trees
 */
const h = (name, par, length, shape, bunkers, water, trees) => ({
  name, par, length, shape, bunkers, water, trees
});

export const COURSES = [
  {
    id: 'seaside-links',
    name: 'Seaside Links',
    subtitle: 'Coastal, windy, unforgiving',
    par: 72,
    windRange: [2.5, 8.5],
    difficulty: 'Moderate',
    theme: {
      sky: 0x6fb6de,
      horizon: 0xcfe4f0,
      fog: 0xcfe4f0,
      fairway: 0x5aa341,
      fairwayAlt: 0x46882f,
      rough: 0x2f6b23,
      green: 0x7cc94e,
      sand: 0xe9d8a6,
      water: 0x2e83ab,
      tree: 0x2c6b3a,
      treeDark: 0x245a31,
      rock: 0x9aa39a,
      accent: '#3fa9d8'
    },
    holes: [
      h('Harbour Head', 4, 360, 'right', 3, 'none', 'light'),
      h('Cliffside Fairway', 4, 375, 'straight', 2, 'side', 'light'),
      h('The Short One', 3, 145, 'straight', 1, 'none', 'light'),
      h('Dune Trap', 5, 455, 'left', 4, 'side', 'medium'),
      h('Windmill Hollow', 4, 345, 'straight', 3, 'none', 'medium'),
      h('The Links Walk', 4, 335, 'sharp', 3, 'both', 'medium'),
      h('Seagull Bay', 3, 150, 'left', 2, 'front', 'light'),
      h('Long Meadow', 5, 480, 'right', 4, 'side', 'dense'),
      h('Old Promenade', 4, 330, 'straight', 2, 'none', 'light'),
      h('Clubhouse Turn', 4, 370, 'right', 3, 'both', 'medium'),
      h('Harbour Light', 4, 340, 'straight', 2, 'side', 'light'),
      h('The Par Three', 3, 140, 'straight', 1, 'none', 'light'),
      h('Heather Bank', 5, 470, 'left', 4, 'none', 'medium'),
      h('Boatyard Bends', 4, 365, 'right', 3, 'side', 'medium'),
      h('The Lighthouse', 4, 350, 'sharp', 3, 'both', 'medium'),
      h('Shell Path', 4, 355, 'straight', 2, 'none', 'medium'),
      h('Cove Green', 3, 155, 'straight', 2, 'front', 'light'),
      h('Homeward Bound', 5, 500, 'right', 4, 'side', 'medium')
    ]
  },
  {
    id: 'pine-valley',
    name: 'Pine Valley',
    subtitle: 'Tight corridors, heavy rough',
    par: 72,
    windRange: [0.8, 3.5],
    difficulty: 'Demanding',
    theme: {
      sky: 0x7fb0d4,
      horizon: 0xc2d8e6,
      fog: 0xc2d8e6,
      fairway: 0x4f9139,
      fairwayAlt: 0x3d7529,
      rough: 0x23501f,
      green: 0x6fbc46,
      sand: 0xdfd2a4,
      water: 0x2f7f92,
      tree: 0x21512c,
      treeDark: 0x1a4224,
      rock: 0x8d938c,
      accent: '#63c98a'
    },
    holes: [
      h('Pine Gate', 4, 370, 'straight', 2, 'none', 'dense'),
      h('Spruce Run', 4, 340, 'left', 3, 'side', 'dense'),
      h('Creek Pocket', 3, 155, 'straight', 1, 'side', 'medium'),
      h('Bear Hollow', 5, 470, 'right', 4, 'side', 'dense'),
      h('Timberline', 4, 355, 'straight', 2, 'none', 'dense'),
      h('The Notch', 4, 360, 'sharp', 3, 'none', 'dense'),
      h('Fern Gully', 3, 150, 'straight', 2, 'none', 'medium'),
      h('Boulder Ridge', 5, 490, 'right', 4, 'none', 'dense'),
      h('Whispering Pines', 4, 345, 'straight', 2, 'side', 'dense'),
      h('Deer Crossing', 4, 375, 'left', 3, 'none', 'dense'),
      h('Aspen Trail', 4, 340, 'straight', 2, 'side', 'medium'),
      h('Sunlit Pocket', 3, 135, 'straight', 1, 'none', 'light'),
      h('Eagle Crag', 5, 480, 'left', 4, 'none', 'dense'),
      h('Cascade Run', 4, 365, 'right', 3, 'side', 'dense'),
      h('Cedar Hollow', 4, 350, 'sharp', 3, 'none', 'dense'),
      h('Moss Bank', 4, 355, 'straight', 2, 'none', 'dense'),
      h('Skyline Green', 3, 160, 'straight', 2, 'side', 'light'),
      h('Home of the Pines', 5, 495, 'right', 4, 'none', 'dense')
    ]
  },
  {
    id: 'desert-dunes',
    name: 'Desert Dunes',
    subtitle: 'Big skies, deep sand traps',
    par: 72,
    windRange: [1.5, 5.5],
    difficulty: 'Scenic',
    theme: {
      sky: 0xe0a45a,
      horizon: 0xf0d3a0,
      fog: 0xf0d3a0,
      fairway: 0x8fae4c,
      fairwayAlt: 0x7a9137,
      rough: 0xa88b47,
      green: 0x86bb4d,
      sand: 0xecd9a4,
      water: 0x3f8fa8,
      tree: 0x6f8a44,
      treeDark: 0x5d7738,
      rock: 0xb08a5e,
      accent: '#e8a33d'
    },
    holes: [
      h('Sandstone Gate', 4, 365, 'straight', 3, 'none', 'light'),
      h('Cactus Flats', 4, 345, 'left', 4, 'none', 'light'),
      h('Coyote Pocket', 3, 145, 'straight', 2, 'none', 'light'),
      h('Big Dune', 5, 465, 'right', 4, 'none', 'medium'),
      h('Mesa Trail', 4, 350, 'straight', 3, 'none', 'light'),
      h('Dry Wash', 4, 360, 'sharp', 4, 'side', 'light'),
      h('Rattler Hole', 3, 150, 'straight', 2, 'none', 'light'),
      h('Red Rock Reach', 5, 485, 'right', 4, 'none', 'medium'),
      h('Ocotillo Lane', 4, 340, 'straight', 3, 'none', 'light'),
      h('Wind Sock', 4, 375, 'right', 3, 'none', 'medium'),
      h('Sunbaked Fairway', 4, 340, 'straight', 3, 'none', 'light'),
      h('Short Desert', 3, 140, 'straight', 2, 'none', 'light'),
      h('Grand Canyon', 5, 475, 'left', 4, 'none', 'medium'),
      h('Mirage Bend', 4, 360, 'right', 3, 'none', 'light'),
      h('Petrified Wood', 4, 350, 'sharp', 4, 'none', 'light'),
      h('Dust Bowl', 4, 355, 'straight', 3, 'none', 'medium'),
      h('Final Bluff', 3, 155, 'straight', 2, 'none', 'light'),
      h('Sunset Ridge', 5, 500, 'right', 4, 'none', 'medium')
    ]
  }
];

export function courseById(id) {
  return COURSES.find((c) => c.id === id) ?? COURSES[0];
}

export function buildCourse(courseId) {
  const course = courseById(courseId);
  const holes = course.holes.map((blueprint, i) => buildHole(course, blueprint, i + 1));
  return { course, holes };
}
