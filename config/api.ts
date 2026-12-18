export const apiConfig = {
  nasa: {
    baseUrl:   'https://api.nasa.gov',
    apod:      'https://science.nasa.gov/wp-json/wp/v2/apod-basic',
    neo:       'https://api.nasa.gov/neo/rest/v1',
    images:    'https://images-api.nasa.gov',
  },

  iss: {
    crew: 'https://raw.githubusercontent.com/corquaid/international-space-station-APIs/main/JSON/people-in-space.json',
    crewSource: 'https://github.com/corquaid/international-space-station-APIs',
  },

  launchLibrary: {
    baseUrl:  'https://ll.thespacedevs.com/2.2.0',
    upcoming: 'https://ll.thespacedevs.com/2.2.0/launch/upcoming',
    previous: 'https://ll.thespacedevs.com/2.2.0/launch/previous',
  },

  deepSpace: {
    baseUrl: 'https://eyes.nasa.gov/api',
  },

  cache: {
    iss:       30,
    launches:  300,
    apod:      3600,
    missions:  600,
    deepSpace: 3600,
  },
} as const
