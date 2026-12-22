// Static mission facts per probe
export const PROBE_FACTS: Record<string, {
  description:  string
  keyFacts:     { label: string; value: string }[]
  achievements: string[]
  instruments:  string[]
}> = {
  'voyager-1': {
    description: 'Voyager 1 is the most distant human-made object in existence, currently traveling through interstellar space beyond the heliosphere. Launched in 1977, it completed flybys of Jupiter and Saturn before continuing outward on its historic journey.',
    keyFacts: [
      { label: 'Launch Vehicle',  value: 'Titan IIIE/Centaur' },
      { label: 'Launch Mass',     value: '721.9 kg' },
      { label: 'Power Source',    value: 'RTG (Radioisotope Thermoelectric Generator)' },
      { label: 'Heliopause Cross',value: 'August 2012' },
      { label: 'Furthest Object', value: 'Yes — all time record' },
      { label: 'Data Rate',       value: '~160 bits/second' },
    ],
    achievements: [
      'First spacecraft to enter interstellar space (2012)',
      'Detailed images of Jupiter\'s Great Red Spot and moons',
      'Discovered active volcanoes on Io (Jupiter\'s moon)',
      'Detailed study of Saturn\'s rings and moon Titan',
      'Took the iconic "Pale Blue Dot" photograph (1990)',
      'Still transmitting data after 46+ years',
    ],
    instruments: [
      'Low-Energy Charged Particle Instrument',
      'Plasma Wave System',
      'Magnetometer',
      'Cosmic Ray Subsystem',
      'Plasma Science Experiment',
    ],
  },
  'voyager-2': {
    description: 'Voyager 2 is the only spacecraft to have visited all four outer planets — Jupiter, Saturn, Uranus, and Neptune. It remains the only probe to have flown past Uranus and Neptune, and is now the second human-made object to reach interstellar space.',
    keyFacts: [
      { label: 'Launch Vehicle',   value: 'Titan IIIE/Centaur' },
      { label: 'Launch Mass',      value: '721.9 kg' },
      { label: 'Power Source',     value: 'RTG (Radioisotope Thermoelectric Generator)' },
      { label: 'Heliopause Cross', value: 'November 2018' },
      { label: 'Unique Record',    value: 'Only craft to visit Uranus & Neptune' },
      { label: 'Data Rate',        value: ''  },
    ],
    achievements: [
      'Only spacecraft to fly by all four outer planets',
      'Discovered 10 new moons of Uranus',
      'Discovered 5 new moons of Neptune',
      'Confirmed Triton\'s geysers and thin atmosphere',
      'Entered interstellar space in 2018',
      'Providing unique measurements from southern heliosphere',
    ],
    instruments: [
      'Plasma Science Experiment',
      'Cosmic Ray Subsystem',
      'Magnetometer',
      'Ultraviolet Spectrometer',
      'Photopolarimeter System',
    ],
  },
  'parker-solar-probe': {
    description: 'Parker Solar Probe is the fastest human-made object ever built and the closest spacecraft to the Sun. It is designed to study the Sun\'s outer corona, solve the mystery of why the corona is hotter than the surface, and understand how the solar wind is accelerated.',
    keyFacts: [
      { label: 'Launch Vehicle',  value: 'Delta IV Heavy' },
      { label: 'Launch Mass',     value: '685 kg' },
      { label: 'Closest Approach', value: '6.16 million km from Sun' },
      { label: 'Peak Speed',      value: '~692,000 km/h' },
      { label: 'Heat Shield',     value: '11.4 cm carbon composite, 1,400°C' },
      { label: 'Total Orbits',    value: '24 planned' },
    ],
    achievements: [
      'Fastest human-made object in history',
      'First spacecraft to fly through the Sun\'s corona',
      'Discovered "switchbacks" in the solar wind',
      'Traced the source of slow solar wind',
      'First images of Venus\'s surface in visible light (through clouds)',
      'Broke its own speed record multiple times',
    ],
    instruments: [
      'FIELDS — Electric/magnetic field measurements',
      'SWEAP — Solar wind particle analyzer',
      'IS☉IS — Energetic particle detector',
      'WISPR — Wide-field imager for corona',
    ],
  },
  'europa-clipper': {
    description: 'Europa Clipper is NASA\'s flagship mission to study Europa, one of Jupiter\'s largest moons, which is believed to harbor a vast liquid water ocean beneath its icy crust. The mission will determine whether Europa has conditions suitable for life.',
    keyFacts: [
      { label: 'Launch Vehicle',    value: 'SpaceX Falcon Heavy' },
      { label: 'Spacecraft Mass',   value: '6,065 kg (fully fueled)' },
      { label: 'Power Source',      value: 'Two 46.3-meter solar arrays' },
      { label: 'Jupiter Arrival',   value: '2030' },
      { label: 'Europa Flybys',     value: '49 planned' },
      { label: 'Mission Duration',  value: '~4 years in Jovian system' },
    ],
    achievements: [
      'NASA\'s largest planetary spacecraft ever built',
      'Carries 9 science instruments',
      'Will map Europa\'s surface in unprecedented detail',
      'Will measure ice shell thickness via radar',
      'Will search for plumes of water vapor',
      'Will assess habitability potential of Europa\'s ocean',
    ],
    instruments: [
      'E-THEMIS — Thermal imaging',
      'EIS — Wide and narrow angle cameras',
      'MASPEX — Mass spectrometer',
      'MISE — Infrared spectrograph',
      'REASON — Ice-penetrating radar',
      'UVS — Ultraviolet spectrograph',
    ],
  },
  'lucy': {
    description: 'Lucy is the first spacecraft to explore the Trojan asteroids — ancient remnants of the early solar system that share Jupiter\'s orbit. Named after the famous fossil that reshaped understanding of human evolution, Lucy aims to similarly transform understanding of planetary origins.',
    keyFacts: [
      { label: 'Launch Vehicle',   value: 'Atlas V 401' },
      { label: 'Spacecraft Mass',  value: '1,550 kg' },
      { label: 'Power Source',     value: 'Two 7.3-meter solar arrays' },
      { label: 'Mission Duration', value: '12 years' },
      { label: 'Asteroid Targets', value: '8 Trojan asteroids + 1 main belt' },
      { label: 'First Flyby',      value: '2025 — Dinkinesh asteroid' },
    ],
    achievements: [
      'First mission to Jupiter\'s Trojan asteroids',
      'Successfully flew by Dinkinesh asteroid (Nov 2023)',
      'Discovered Dinkinesh has a contact binary satellite — Selam',
      'Will visit more asteroids than any previous mission',
      'Carries a message plaque to future generations',
      'Will return to Earth for gravity assists twice',
    ],
    instruments: [
      'L\'Ralph — Visible/infrared spectrograph',
      'L\'LORRI — Long-range reconnaissance imager',
      'L\'TES — Thermal emission spectrometer',
      'TTCam — Terminal tracking camera',
    ],
  },
}
