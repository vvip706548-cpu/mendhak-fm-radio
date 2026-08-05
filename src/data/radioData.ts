import {
  RadioStation,
  MemoryMoment,
  GiftSettings,
  RadioConfig,
  AppearanceConfig,
  EmotionalMessageItem,
  RJVoiceClips,
  LoveLetterData,
} from '../types';

export const DEFAULT_LOVE_LETTER: LoveLetterData = {
  title: 'A Love Letter For My Favorite Listener',
  subtitle: 'Written from the deepest corner of my heart',
  senderName: 'Your Mendhak 🐸',
  recipientName: 'My Special Listener 💖',
  dateStr: 'Forever & Always',
  sealEmoji: '💌',
  fontStyle: 'romantic_handwritten',
  bgMusicPreset: 'soft_piano',
  pages: [
    {
      id: 'page-1',
      title: 'Dearest Love,',
      content: `If you are opening this letter, it means you have tuned in to our private radio broadcast — a quiet sanctuary built exclusively for you.

From the very first moment you walked into my life, everything became softer, warmer, and endlessly brighter. Like a sweet acoustic melody playing quietly on a rainy afternoon, your presence brings peace to my heart.`,
      illustrationEmoji: '🌸',
    },
    {
      id: 'page-2',
      title: 'Our Sweetest Echoes',
      content: `I wanted to create Mendhak FM so that no matter where you are, or how long your day has been, you can always put on your headphones, press play, and feel like I am holding your hand right beside you.

Through every sunrise, every quiet night under starry skies, and every song on this station, my love for you remains constant, deep, and true.`,
      illustrationEmoji: '🌙',
    },
    {
      id: 'page-3',
      title: 'My Forever Promise',
      content: `I promise to always be your safe haven, your biggest cheerleader, and the one who loves all your quiet thoughts and gentle giggles.

Thank you for being the most precious gift in my world. Tune in anytime you miss me — my heart is always broadcasting for you.`,
      illustrationEmoji: '💖',
    },
  ],
  psNote: 'P.S. Hug your favorite plushie tight tonight! Sending you a million warm virtual hugs across the airwaves. 🐸✨',
};

export const DEFAULT_GIFT_SETTINGS: GiftSettings = {
  listenerName: 'Special Listener',
  senderName: 'Mendhak 🐸',
  customHeader: 'Made with love for one special listener.',
  customSecretMessage: 'Every time you tune into this station, remember that somewhere out there, someone is thinking of you with a heart full of love and a smile on their face.',
  anniversaryDate: 'Our Special Day',
  loveLetter: DEFAULT_LOVE_LETTER,
};

export const RADIO_STATIONS: RadioStation[] = [
  {
    id: 'station-1',
    frequency: 88.5,
    name: 'Midnight Whispers FM',
    tagline: 'Soft lullabies, late night thoughts & calm starry skies',
    hostName: 'Mendhak at Night 🌙',
    hostAvatar: '🐸✨',
    themeColor: '#FFD6E7',
    bgGradient: 'from-[#FFF8EE] via-[#FFD6E7]/50 to-[#3A2E39]/20',
    voiceNote: {
      title: 'Host Message 🎙️',
      transcript: "Hello Mendhak... welcome back to your private broadcast. I hope you're smiling. Our next song is dedicated to a beautiful late night memory under the calm starry sky.",
      audioEffect: 'soft-vinyl'
    },
    secretLetter: {
      title: 'A Midnight Letter For You',
      content: 'When the rest of the world goes quiet, my thoughts always drift back to you. Like a soft radio frequency playing quietly in the background, you are my favorite song that never gets old.',
      pSNote: 'P.S. Hug your pillow tight tonight — sending you a warm virtual hug!'
    },
    playlist: [
      {
        id: 't1',
        title: 'Starry Night Lullaby',
        artist: 'Mendhak Live Ensemble',
        duration: '3:45',
        genre: 'Lo-Fi Chill',
        mood: 'Sleepy & Peaceful',
        bpm: 60,
        baseNotes: [261.63, 329.63, 392.00, 493.88], // Cmaj7
        vinylVolume: 0.15,
        audioUrl: '/assets/audio/starry_night_lullaby.wav',
        coverArtUrl: '/assets/covers/frog-couple.png'
      },
      {
        id: 't2',
        title: 'Moonlight Serenade',
        artist: 'Cute Frog Quintet',
        duration: '4:10',
        genre: 'Cozy Piano',
        mood: 'Romantic',
        bpm: 65,
        baseNotes: [220.00, 261.63, 329.63, 392.00], // Am7
        vinylVolume: 0.1,
        audioUrl: '/assets/audio/moonlight_serenade.wav',
        coverArtUrl: '/assets/covers/vintage_love_radio_1785687408131.jpg'
      }
    ]
  },
  {
    id: 'station-2',
    frequency: 92.1,
    name: 'Morning Bloom FM',
    tagline: 'Fresh morning breeze, birdsong & gentle hopeful acoustic melodies',
    hostName: 'Chicku Morning Host 🌸',
    hostAvatar: '🐥🌸',
    themeColor: '#FFF3B0',
    bgGradient: 'from-[#FFF8EE] via-[#FFF3B0]/60 to-[#D8F3DC]/50',
    voiceNote: {
      title: 'Host Message 🎙️',
      transcript: "Good morning Mendhak! The sun is rising, and the morning birds are singing just for you. Take a deep breath of fresh morning air and let this next song brighten your day.",
      audioEffect: 'soft-birds'
    },
    secretLetter: {
      title: 'Morning Bloom Notes',
      content: 'Every sunrise reminds me how lucky I am to have you in my life. You bring warm sunlight into my darkest mornings.',
      pSNote: 'P.S. Have a wonderful day ahead, my favorite frog!'
    },
    playlist: [
      {
        id: 't3',
        title: 'Sunrise Dewdrops',
        artist: 'Morning Bloom Trio',
        duration: '3:20',
        genre: 'Acoustic Folk',
        mood: 'Hopeful & Bright',
        bpm: 82,
        baseNotes: [293.66, 369.99, 440.00, 554.37], // Dmaj7
        vinylVolume: 0.05,
        audioUrl: '/assets/audio/sunrise_dewdrops.wav',
        coverArtUrl: '/assets/covers/frog_chick_couple_1785687544046.jpg'
      },
      {
        id: 't4',
        title: 'Morning Coffee Smile',
        artist: 'Chicku Acoustic',
        duration: '3:35',
        genre: 'Warm Guitars',
        mood: 'Gentle',
        bpm: 78,
        baseNotes: [261.63, 329.63, 392.00, 440.00], // C6
        vinylVolume: 0.05,
        audioUrl: '/assets/audio/morning_coffee_smile.wav',
        coverArtUrl: '/assets/covers/mendhak-cover.png'
      }
    ]
  },
  {
    id: 'station-3',
    frequency: 94.3,
    name: 'Rain Memories FM',
    tagline: 'Warm cocoa, cozy blankets & gentle acoustic raindrops',
    hostName: 'Chicku in the Rain ☔',
    hostAvatar: '🐥☔',
    themeColor: '#D8F3DC',
    bgGradient: 'from-[#FFF8EE] via-[#D8F3DC]/60 to-[#BEE3F8]/50',
    voiceNote: {
      title: 'Host Message 🎙️',
      transcript: "Welcome back to 94.3 Rain Memories FM. Outside it might be rainy or cold, but right here under our small umbrella, it's always warm and safe. Stay right here with me.",
      audioEffect: 'soft-rain'
    },
    secretLetter: {
      title: 'Our Rainy Window Pane',
      content: 'Do you remember how peaceful it feels when raindrops hit the window while you are inside wrapped in a soft blanket? That exact feeling of safety and comfort is what you give me every single day.',
      pSNote: 'P.S. I brought two cups of warm cocoa — one for you and one for me!'
    },
    playlist: [
      {
        id: 't5',
        title: 'Raindrops on the Leaves',
        artist: 'Acoustic Mendhak',
        duration: '3:30',
        genre: 'Acoustic Guitar',
        mood: 'Comforting',
        bpm: 72,
        baseNotes: [174.61, 220.00, 261.63, 329.63], // Fmaj7
        rainVolume: 0.35,
        audioUrl: '/assets/audio/raindrops_on_leaves.wav',
        coverArtUrl: '/assets/covers/default-cover.png'
      },
      {
        id: 't6',
        title: 'Warm Blanket Melody',
        artist: 'Soft Chick Trio',
        duration: '3:50',
        genre: 'Chilled Vibes',
        mood: 'Relaxing',
        bpm: 68,
        baseNotes: [196.00, 246.94, 293.66, 329.63], // G6
        rainVolume: 0.25,
        audioUrl: '/assets/audio/warm_blanket_melody.wav',
        coverArtUrl: '/assets/covers/frog-couple.png'
      }
    ]
  },
  {
    id: 'station-4',
    frequency: 98.7,
    name: 'Golden Hour FM',
    tagline: 'Sweet nostalgia, butterfly smiles & golden sunshine memories',
    hostName: 'Mendhak & Chicku Live ✨',
    hostAvatar: '🐸✨🐥',
    themeColor: '#FFF3B0',
    bgGradient: 'from-[#FFF8EE] via-[#FFF3B0]/70 to-[#FFD8C2]/60',
    voiceNote: {
      title: 'Host Message 🎙️',
      transcript: "You are listening to 98.7 Golden Hour FM! As the golden sun sets, I want to remind you that every moment spent with you is a golden memory I hold close to my heart.",
      audioEffect: 'warm-spark'
    },
    secretLetter: {
      title: 'The Butterfly Effect',
      content: 'If I could go back in time to the day I first knew you, I would choose you all over again without a second thought. You make ordinary moments feel like magic.',
      pSNote: 'P.S. Your smile is still my absolute favorite thing in the universe.'
    },
    playlist: [
      {
        id: 't7',
        title: 'Golden Hour Smile',
        artist: 'Love Broadcast Live',
        duration: '3:15',
        genre: 'Sweet Pop',
        mood: 'Joyful & Warm',
        bpm: 85,
        baseNotes: [261.63, 329.63, 392.00, 523.25], // C major
        vinylVolume: 0.05,
        audioUrl: '/assets/audio/golden_hour_smile.wav',
        coverArtUrl: '/assets/covers/vintage_love_radio_1785687408131.jpg'
      },
      {
        id: 't8',
        title: 'Butterflies in My Heart',
        artist: 'Froggy Beats',
        duration: '3:40',
        genre: 'Upbeat Lo-Fi',
        mood: 'Playful',
        bpm: 80,
        baseNotes: [220.00, 293.66, 349.23, 440.00], // Dm7
        vinylVolume: 0.05,
        audioUrl: '/assets/audio/butterflies_in_my_heart.wav',
        coverArtUrl: '/assets/covers/frog_chick_couple_1785687544046.jpg'
      }
    ]
  },
  {
    id: 'station-5',
    frequency: 107.9,
    name: 'Mendhak Forever FM',
    tagline: 'Deep love, eternal promises & heartfelt affection',
    hostName: 'Your Mendhak Forever 💖',
    hostAvatar: '🐸💖🐥',
    themeColor: '#FF9A9A',
    bgGradient: 'from-[#FFF8EE] via-[#FF9A9A]/40 to-[#FFD6E7]/70',
    voiceNote: {
      title: 'Host Message 🎙️',
      transcript: "107.9 FM — Mendhak Forever. On this frequency, time stands still. No matter how busy life gets or where the days take us, this station will always be right here, playing just for you.",
      audioEffect: 'soft-tape'
    },
    secretLetter: {
      title: 'My Forever Dedication',
      content: 'If love were a radio signal, mine would travel across oceans and mountains without ever fading. Thank you for being the sweetest part of my life story. I love you more than words could ever explain.',
      pSNote: 'P.S. Whenever you miss me, open Mendhak FM and press play.'
    },
    playlist: [
      {
        id: 't9',
        title: 'Eternal Piano Waltz',
        artist: 'Mendhak Symphony',
        duration: '4:30',
        genre: 'Neoclassical Piano',
        mood: 'Deeply Moving',
        bpm: 56,
        baseNotes: [130.81, 164.81, 196.00, 246.94], // Cmaj7 low
        vinylVolume: 0.1,
        audioUrl: '/assets/audio/eternal_piano_waltz.wav',
        coverArtUrl: '/assets/covers/mendhak-cover.png'
      },
      {
        id: 't10',
        title: 'Infinite Heartbeats',
        artist: 'Private Broadcast',
        duration: '4:15',
        genre: 'Ambient Strings',
        mood: 'Warm & Infinite',
        bpm: 60,
        baseNotes: [146.83, 174.61, 220.00, 261.63], // Dm7 low
        vinylVolume: 0.1,
        audioUrl: '/assets/audio/infinite_heartbeats.wav',
        coverArtUrl: '/assets/covers/default-cover.png'
      }
    ]
  }
];

export const MEMORY_MOMENTS: MemoryMoment[] = [
  {
    id: 'm1',
    title: 'The First Late Night Conversation',
    date: 'A cherished night',
    description: 'We talked until the sun started rising, realizing we never wanted the conversation to end.',
    emoji: '🌙'
  },
  {
    id: 'm2',
    title: 'Shared Laughter & Inside Jokes',
    date: 'Every single day',
    description: 'The silly jokes that only we understand, turning ordinary days into bright memories.',
    emoji: '🐸'
  },
  {
    id: 'm3',
    title: 'Cozy Rain & Warm Tea',
    date: 'A rainy afternoon',
    description: 'Listening to music together while raindrops tapped softly against the roof.',
    emoji: '☕'
  },
  {
    id: 'm4',
    title: 'My Favorite Smile',
    date: 'Always',
    description: 'The way your eyes light up when you smile — my absolute favorite sight in the world.',
    emoji: '🌸'
  }
];

export const DEFAULT_RADIO_CONFIG: RadioConfig = {
  stationName: 'Mendhak FM',
  subtitle: 'A Private Love Broadcast',
  welcomeMessage: 'Hello Mendhak... welcome to your private radio.',
  endingMessage: 'Thank you for listening. This broadcast is forever yours. 🐸❤️🐥',
  onAirText: 'NOW BROADCASTING LIVE',
  adminPassword: 'mendhak@2026',
  welcomeSentences: [
    "Hello Mendhak... 🐸💛",
    "Welcome to your private radio.",
    "This isn't just music.",
    "Every song here was chosen especially for you.",
    "Every pause holds a memory.",
    "Every lyric says something I couldn't always express.",
    "Take a deep breath...",
    "Smile...",
    "Enjoy your private broadcast."
  ]
};

export const DEFAULT_APPEARANCE_CONFIG: AppearanceConfig = {
  bgColorScheme: 'cream-pastel',
  emojiDensity: 'medium',
  enableRain: true,
  enableSparkles: true,
};

export const DEFAULT_EMOTIONAL_MESSAGES: EmotionalMessageItem[] = [
  {
    id: 'em-1',
    title: "💛 Heartbeat Dedication",
    quote: "This next song reminds me of you.",
    subtext: "Song transitioning with love...",
    triggerAfterSongIndex: 0
  },
  {
    id: 'em-2',
    title: "🐸 Froggy Note",
    quote: "Some feelings are easier to send through music.",
    subtext: "Playing especially for you...",
    triggerAfterSongIndex: 1
  },
  {
    id: 'em-3',
    title: "🌙 Night Thought",
    quote: "Thank you for listening.",
    subtext: "Savor this quiet moment...",
    triggerAfterSongIndex: 2
  },
  {
    id: 'em-4',
    title: "🌸 Warm Embrace",
    quote: "In every pause between notes, I am sending you a warm, quiet hug.",
    subtext: "Tuning into your heart...",
    triggerAfterSongIndex: 3
  }
];

export const DEFAULT_RJ_VOICES: RJVoiceClips = {
  introTranscript: "Hello Mendhak... welcome back to your private broadcast. I hope you're smiling.",
  betweenSongClips: [
    { id: 'rj-1', title: 'Warm Hug Interlude', transcript: "Our next song is dedicated to a beautiful memory we shared together." },
    { id: 'rj-2', title: 'Late Night Thought', transcript: "Stay cozy, take a deep breath, and let the music surround you with warmth." }
  ],
  endingTranscript: "Thank you for spending time with Mendhak FM. Remember, you are deeply loved."
};

