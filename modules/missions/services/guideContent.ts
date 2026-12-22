import type { FaqEntry } from '../../seo/jsonLd'

type Topic =
  | { kind: 'agency' | 'destination'; key: string }
  | { kind: 'compare'; pair: [string, string] }
  | { kind: 'upcoming'; year?: string }

export type GuideCopy = Topic & {
  title: string
  intro: string
  focus: string
  explanation: string
  questions: FaqEntry[]
  further: [string, string]
}

// A new filter value does not automatically create an editorial page. Each
// guide answers a distinct reader question, even for a single mission.
export const guideContent: GuideCopy[] = [
  {
    kind: 'agency', key: 'isro', title: 'ISRO missions',
    intro: 'Explore India’s space missions and see how the Chandrayaan programme takes lunar science from orbit to the laboratory.',
    focus: 'What changes when a lander has to come home?',
    explanation: 'An orbiter can survey a large region. A lander can examine a much smaller patch of ground in detail. A sample return mission adds another challenge. After collecting material, the spacecraft must lift it off the Moon, protect it on the way home and deliver it to scientists on Earth. Each step shapes how much material the mission can carry.',
    questions: [
      { question: 'What does ISRO stand for?', answer: 'ISRO is the Indian Space Research Organisation. The missions listed here have ISRO as their lead agency in the Antariksham catalogue.' },
      { question: 'What is the goal of Chandrayaan-4?', answer: 'The goal is to collect lunar material and return it to Earth. Scientists could then study individual grains with laboratory instruments and preserve some of the sample for future research.' },
    ],
    further: ['Indian Space Research Organisation', 'https://www.isro.gov.in/'],
  },
  {
    kind: 'agency', key: 'nasa', title: 'NASA missions',
    intro: 'Explore NASA spacecraft by destination and discover how a telescope, a planetary probe and a sample return mission investigate different questions.',
    focus: 'Three ways to investigate a distant world',
    explanation: 'A telescope collects light from a distance. A probe can fly through the environment around a planet and measure its magnetic field or the particles nearby. A sample return mission brings a small piece of a world into a laboratory. Choosing between these approaches depends on what scientists need to measure and how closely they need to look.',
    questions: [
      { question: 'Which agency leads these missions?', answer: 'NASA is the US National Aeronautics and Space Administration. These records group missions by lead agency. International partners can also build instruments, operate spacecraft and analyse data.' },
      { question: 'How can a mission keep collecting data after its main encounter?', answer: 'A spacecraft can continue to measure its surroundings as it travels. Voyager 1, for example, flew past Jupiter and Saturn before reaching interstellar space.' },
    ],
    further: ['NASA mission directory', 'https://www.nasa.gov/missions/'],
  },
  {
    kind: 'destination', key: 'moon', title: 'Moon missions',
    intro: 'Explore lunar missions and learn how orbiters, landers and sample return spacecraft study the Moon at different scales.',
    focus: 'Why the landing site matters',
    explanation: 'Near the lunar poles the Sun stays low in the sky. A crater floor can remain in shadow while a nearby ridge receives sunlight. Those differences affect the temperature of the soil, the power available to a solar array and what a spacecraft can learn from a particular site.',
    questions: [
      { question: 'What is lunar regolith?', answer: 'Regolith is the loose layer of dust, broken rock and other fragments covering the lunar surface. Impacts have repeatedly broken up and mixed this material.' },
      { question: 'How do scientists choose where to collect a sample?', answer: 'Orbital maps help identify terrain and minerals of interest. Landing teams also need a safe approach and a surface where the sampling tool can reach the material.' },
    ],
    further: ['Lunar science and news', '/explore/topics/moon'],
  },
  {
    kind: 'destination', key: 'mars', title: 'Mars missions',
    intro: 'Follow the path of a Martian rock from field observations to sample collection and see what a return mission would involve.',
    focus: 'Why record where a rock came from?',
    explanation: 'A rock core carries a chemical record. Its position within a layer of sediment also tells a story. Photographs, maps and measurements taken before drilling help scientists connect a tiny sample to the history of a much larger landscape. Those records travel as data even while the rock remains on Mars.',
    questions: [
      { question: 'What is the difference between collecting and returning a sample?', answer: 'A rover can drill a core, seal it in a tube and store it on Mars. Returning the tube would require another sequence of operations, including launch from the Martian surface and delivery to Earth.' },
      { question: 'Why analyse Martian material on Earth?', answer: 'Earth laboratories can use large, power-hungry instruments. Different teams can also repeat a measurement or examine the same material using complementary techniques.' },
    ],
    further: ['Mars research and news', '/explore/topics/mars'],
  },
  {
    kind: 'destination', key: 'jupiter', title: 'Jupiter missions',
    intro: 'Explore spacecraft studying Jupiter and its moons, including the close passes that let scientists investigate Europa’s icy surface.',
    focus: 'How a series of flybys builds a map',
    explanation: 'A close pass gives a spacecraft a detailed view of a narrow strip of terrain. Later passes can cross other regions at different angles. Scientists can combine the overlapping observations to map surface features and compare what cameras see with measurements from radar and other instruments.',
    questions: [
      { question: 'Why orbit Jupiter to study Europa?', answer: 'An orbit around Jupiter can repeatedly bring a spacecraft close to Europa. Between encounters the spacecraft can travel away from the most intense radiation near the moon and transmit stored observations.' },
      { question: 'Can a flyby establish whether life exists on Europa?', answer: 'A flyby can help investigate conditions that could support life, such as the presence of liquid water and the chemistry of the surface. Those observations alone cannot establish that organisms exist.' },
    ],
    further: ['Explore the giant planets', '/explore/topics/giant-planets'],
  },
  {
    kind: 'compare', pair: ['chandrayaan-4', 'mars-sample-return'], title: 'Chandrayaan-4 vs Mars Sample Return',
    intro: 'Both projects aim to bring material to Earth. Compare the journeys a lunar sample and a Martian rock would need to make.',
    focus: 'The first obstacle is leaving the surface',
    explanation: 'The Moon has weaker gravity than Mars and almost no atmosphere. A vehicle leaving Mars must climb through an atmosphere and overcome a stronger gravitational pull. A Mars return flight also has to account for how Earth and Mars move around the Sun. Those constraints influence the size of the ascent vehicle and the timing of the trip home.',
    questions: [
      { question: 'What would the two missions bring back?', answer: 'Chandrayaan-4 targets material from the Moon. The Mars Sample Return campaign concerns samples collected on Mars, including rock cores sealed by the Perseverance rover.' },
      { question: 'Why transfer samples between spacecraft?', answer: 'A small ascent vehicle can lift the sample to orbit. A separate spacecraft can carry the equipment and propellant needed for the longer journey to Earth, reducing the mass that must land and lift off again.' },
    ],
    further: ['Explore lunar science', '/explore/topics/moon'],
  },
  {
    kind: 'compare', pair: ['europa-clipper', 'jwst'], title: 'Europa Clipper vs James Webb Space Telescope',
    intro: 'Compare a spacecraft designed for close flybys of Europa with an infrared telescope that studies distant objects from space.',
    focus: 'What can a close pass measure?',
    explanation: 'Webb separates infrared light into wavelengths to investigate the composition and temperature of distant objects. Europa Clipper can sample the local environment near Europa. Its radar can probe the ice, while its cameras record surface features along a flyby track. The two approaches connect observations made at very different distances.',
    questions: [
      { question: 'Does Webb travel to each object it observes?', answer: 'Webb operates near the Sun–Earth L2 point. It points its mirror at different targets as it moves around the Sun with Earth.' },
      { question: 'What does Europa Clipper investigate?', answer: 'Europa Clipper investigates whether Jupiter’s moon Europa has conditions that could support life. Its observations address the ice shell, the composition of the surface and the geology of the moon.' },
    ],
    further: ['Europa Clipper in the deep space tracker', '/live/deep-space/europa-clipper'],
  },
  {
    kind: 'upcoming', title: 'Upcoming space missions by year',
    intro: 'Find missions preparing for launch. See which targets have a current editorial review and which plans are still awaiting a reliable date.',
    focus: 'How to read a launch target',
    explanation: 'A launch year gives a broad planning horizon. A target month narrows it down, and an exact day can still change after testing or a weather delay. We group a mission by year only while its source review is current and the stated launch period has not passed.',
    questions: [
      { question: 'Why is a mission missing a launch year?', answer: 'Some projects have no target yet. Others have an older schedule or a date that still needs a source check. They stay outside the year lists until the schedule is reviewed.' },
      { question: 'Does reaching a launch date mean a mission has launched?', answer: 'A date can pass during a delay. We keep the mission’s recorded status until the outcome is updated. Check the launch schedule for the latest countdown information.' },
    ],
    further: ['Launch schedule', '/live/launches'],
  },
]
