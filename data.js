/* CommonGround — seed content and helpers
   Everything here is fictional, local demo data for the Riverside skill exchange. */
(function () {
  'use strict';

  const PHOTO = 'assets/photos/';

  const CATEGORIES = [
    {
      id: 'tutoring',
      name: 'Tutoring',
      tile: 'Tutoring',
      icon: 'book',
      tint: '#FBEABB',
      ink: '#855608',
      desc: 'Study sessions, essays & exam prep'
    },
    {
      id: 'tech',
      name: 'Tech help',
      tile: 'Tech help',
      icon: 'laptop',
      tint: '#D8EBFB',
      ink: '#1D5B8E',
      desc: 'Laptops, tablets & digital confidence'
    },
    {
      id: 'garden',
      name: 'Garden & repair',
      tile: 'Garden & repair',
      icon: 'leaf',
      tint: '#DCEFE0',
      ink: '#2B6944',
      desc: 'Plants, bikes, tools & fixing things'
    },
    {
      id: 'cooking',
      name: 'Cooking & meals',
      tile: 'Cooking',
      icon: 'pot',
      tint: '#FBE0D4',
      ink: '#A44629',
      desc: 'Batch cooks, baking & kitchen skills'
    },
    {
      id: 'creative',
      name: 'Creative',
      tile: 'Creative',
      icon: 'palette',
      tint: '#E9E1FB',
      ink: '#593B9E',
      desc: 'Design, music, writing & making'
    },
    {
      id: 'errands',
      name: 'Moving & errands',
      tile: 'Moving & errands',
      icon: 'box',
      tint: '#F4E7D3',
      ink: '#7D592B',
      desc: 'Lifting, carrying & practical help'
    }
  ];

  const PEOPLE = {
    jordan: {
      id: 'jordan',
      name: 'Jordan Park',
      firstName: 'Jordan',
      role: 'Computer Science · Year 2',
      bio: 'Trying to make series and sequences finally click before finals. Happy to swap Python help, basketball or dog-walking in return.',
      neighborhood: 'Campus',
      avatar: PHOTO + 'jordan.jpg',
      joined: 'September 2026',
      swaps: 4
    },
    dev: {
      id: 'dev',
      name: 'Dev Shah',
      firstName: 'Dev',
      role: 'Campus IT volunteer',
      bio: 'I keep the Makerspace laptops alive in my spare time. Bring yours — slow, noisy or mysterious — and we’ll sort it out together.',
      neighborhood: 'Campus',
      avatar: PHOTO + 'dev.jpg',
      joined: 'January 2026',
      swaps: 17
    },
    rosa: {
      id: 'rosa',
      name: 'Rosa Martinez',
      firstName: 'Rosa',
      role: 'Community gardener · grad student',
      bio: 'I look after the Maple Street beds and always need an extra pair of hands. I’ll trade garden know-how for good company and strong tea.',
      neighborhood: 'Maple Street',
      avatar: PHOTO + 'rosa.jpg',
      joined: 'February 2026',
      swaps: 12
    },
    amara: {
      id: 'amara',
      name: 'Amara Brooks',
      firstName: 'Amara',
      role: 'Neighbor & batch-cook',
      bio: 'Cooking for the whole week is my love language. I’ll happily share recipes, generous portions and a calm Sunday kitchen.',
      neighborhood: 'Elm & 4th',
      avatar: PHOTO + 'amara.jpg',
      joined: 'March 2026',
      swaps: 9
    },
    leo: {
      id: 'leo',
      name: 'Leo Bennett',
      firstName: 'Leo',
      role: 'New to Riverside',
      bio: 'Just moved into Harbor House with an unreasonable number of books. Looking for moving hands — and happy to return the favour with coffee runs or heavy lifting.',
      neighborhood: 'Harbor House',
      avatar: PHOTO + 'leo.jpg',
      joined: 'November 2026',
      swaps: 1
    },
    sofia: {
      id: 'sofia',
      name: 'Sofia Reyes',
      firstName: 'Sofia',
      role: 'Design student · club volunteer',
      bio: 'I make posters for student societies and neighborhood causes. Give me a rough idea and I’ll make it look like you meant it.',
      neighborhood: 'Arts Quarter',
      avatar: PHOTO + 'sofia.jpg',
      joined: 'September 2026',
      swaps: 7
    },
    grace: {
      id: 'grace',
      name: 'Grace Miller',
      firstName: 'Grace',
      role: 'Parent & library volunteer',
      bio: 'Mum to Mia, a chapter-book enthusiast. We spend most Tuesday afternoons in the kids’ corner and would love a regular reading buddy.',
      neighborhood: 'Library Hill',
      avatar: PHOTO + 'grace.jpg',
      joined: 'April 2026',
      swaps: 3
    },
    theo: {
      id: 'theo',
      name: 'Theo Hart',
      firstName: 'Theo',
      role: 'Music student',
      bio: 'I believe anyone can play a song by the end of one evening. Two spare guitars, endless patience, zero sheet music required.',
      neighborhood: 'Campus',
      avatar: PHOTO + 'theo.jpg',
      joined: 'October 2026',
      swaps: 5
    },
    arthur: {
      id: 'arthur',
      name: 'Arthur Willis',
      firstName: 'Arthur',
      role: 'Willow Court resident',
      bio: 'Retired history teacher and proud grandad. I’ve just been given a tablet and I’m determined to master video calls.',
      neighborhood: 'Willow Court',
      avatar: PHOTO + 'arthur.jpg',
      joined: 'June 2026',
      swaps: 2
    },
    nora: {
      id: 'nora',
      name: 'Nora Ellis',
      firstName: 'Nora',
      role: 'Career peer advisor',
      bio: 'I’ve reviewed a lot of internship applications — and I actually enjoy it. Let’s make your experience sound as good as it is.',
      neighborhood: 'Campus',
      avatar: PHOTO + 'nora.jpg',
      joined: 'January 2026',
      swaps: 11
    }
  };

  function dateAt(daysFromNow, hour, minute) {
    const d = new Date();
    d.setDate(d.getDate() + daysFromNow);
    d.setHours(hour || 0, minute || 0, 0, 0);
    return d.toISOString();
  }

  function hoursAgo(hours) {
    return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
  }

  function minutesAgo(minutes) {
    return new Date(Date.now() - minutes * 60 * 1000).toISOString();
  }

  function makeId(prefix) {
    return prefix + '-' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
  }

  function buildSeedState() {
    const maya = {
      id: 'maya',
      name: 'Maya Chen',
      firstName: 'Maya',
      role: 'Environmental Science · Year 3',
      email: 'maya.chen@riverside.edu',
      neighborhood: 'Riverside',
      avatar: PHOTO + 'maya.jpg',
      joined: 'September 2026',
      bio: 'Environmental Science student, weekend gardener and firm believer that neighbors make the best teachers.',
      credits: 3.5
    };

    const listings = [
      {
        id: 'l-move',
        type: 'request',
        category: 'errands',
        hostId: 'leo',
        title: 'Two extra hands to move boxes into a new flat',
        description: 'Moving into Harbor House with way too many books. We’ll carry boxes up one flight of stairs, and I’ll order pizza for the crew after we’re done.',
        credits: 2,
        location: 'Harbor House Apartments · Building B',
        date: dateAt(7, 14, 0),
        postedAt: hoursAgo(5),
        tags: ['Moving', 'Weekend']
      },
      {
        id: 'l-calc',
        type: 'request',
        category: 'tutoring',
        hostId: 'jordan',
        title: 'Calculus II study session before finals',
        description: 'I’m stuck on series and sequences and could use a patient walkthrough. I’ll bring past papers, a quiet room and coffee.',
        credits: 1.5,
        location: 'Riverside Library · Study Room 204',
        date: dateAt(4, 17, 30),
        postedAt: hoursAgo(7),
        tags: ['Exams', 'Math']
      },
      {
        id: 'l-tablet',
        type: 'request',
        category: 'tech',
        hostId: 'arthur',
        title: 'Set up a tablet for video calls with family',
        description: 'My daughter sent me a tablet so I can call my grandchildren, but the buttons are winning. I’d love help setting up contacts, video calling and a bigger font.',
        credits: 1,
        location: 'Willow Court Senior Center · Lounge',
        date: dateAt(5, 11, 0),
        postedAt: hoursAgo(9),
        tags: ['Patience welcome', 'Seniors']
      },
      {
        id: 'l-laptop',
        type: 'offer',
        category: 'tech',
        hostId: 'dev',
        title: 'I’ll tune up your slow laptop (or teach you how)',
        description: 'We’ll clear the clutter, check startup apps and set up backups together at the Makerspace. Bring your charger — leave with a faster machine and a few new tricks.',
        credits: 1,
        location: 'Campus Makerspace · Desk 3',
        date: dateAt(5, 15, 0),
        postedAt: hoursAgo(27),
        tags: ['Laptops', 'One-to-one']
      },
      {
        id: 'l-poster',
        type: 'offer',
        category: 'creative',
        hostId: 'sofia',
        title: 'A poster or flyer designed for your club or cause',
        description: 'Tell me the event, the vibe and the details — I’ll design a print-ready flyer and a square social version. Great for society drives, bake sales and neighborhood notices.',
        credits: 1,
        location: 'Design Lab · Arts Building (or remote)',
        date: dateAt(9, 18, 0),
        postedAt: hoursAgo(31),
        tags: ['Design', 'Remote-friendly']
      },
      {
        id: 'l-garden',
        type: 'request',
        category: 'garden',
        hostId: 'rosa',
        title: 'Extra hands to turn a raised garden bed',
        description: 'The Maple Street beds need one more pair of hands before winter planting. We’ll loosen soil, add compost and plant garlic — gloves, tools and hot cider provided.',
        credits: 2,
        location: 'Maple Street Community Garden',
        date: dateAt(7, 10, 0),
        postedAt: hoursAgo(50),
        tags: ['Outdoors', 'Weekend']
      },
      {
        id: 'l-bike',
        type: 'request',
        category: 'garden',
        hostId: 'maya',
        title: 'Bike tune-up buddy for my commuter bike',
        description: 'My bike has been sitting all term and the gears sound… creative. I have tools, a repair stand and snacks — I’d love a patient person to walk me through a basic tune-up so I can do it myself next time.',
        credits: 1,
        location: 'Riverside Bike Co-op',
        date: dateAt(11, 11, 0),
        postedAt: hoursAgo(23),
        tags: ['Bikes', 'Learn together']
      },
      {
        id: 'l-reading',
        type: 'request',
        category: 'tutoring',
        hostId: 'grace',
        title: 'A weekly reading buddy for my 8-year-old',
        description: 'Mia is a curious reader who’s just getting confident with chapter books. Looking for someone who can read aloud together for an hour after school — library corner, tea and biscuits included.',
        credits: 1,
        location: 'Riverside Public Library · Kids’ corner',
        date: dateAt(10, 16, 0),
        postedAt: hoursAgo(49),
        tags: ['Kids', 'Weekly']
      },
      {
        id: 'l-lasagna',
        type: 'offer',
        category: 'cooking',
        hostId: 'amara',
        title: 'Sunday batch-cook: veggie lasagna for your week',
        description: 'I’ll make a big tray of seasonal veggie lasagna (meat-free, easy on the dairy) and pack it into four ready-to-reheat portions. Pick up Sunday afternoon, or I can drop it nearby.',
        credits: 1.5,
        location: 'Pickup near Elm & 4th',
        date: dateAt(8, 12, 0),
        postedAt: hoursAgo(72),
        tags: ['Meal prep', 'Vegetarian']
      },
      {
        id: 'l-resume',
        type: 'offer',
        category: 'tutoring',
        hostId: 'nora',
        title: 'Resume & internship application review',
        description: 'Bring a draft (or a blank page) and we’ll shape it into something you’re proud to send. We’ll tighten your story, highlight transferable skills and prep for career fair questions. Remote or in person.',
        credits: 1,
        location: 'Career Hub · Table 6 (or video call)',
        date: dateAt(9, 19, 0),
        postedAt: hoursAgo(96),
        tags: ['Careers', 'Remote-friendly']
      },
      {
        id: 'l-guitar',
        type: 'offer',
        category: 'creative',
        hostId: 'theo',
        title: 'Beginner guitar jam: your first four chords',
        description: 'Borrow one of my two spare acoustics and learn four chords that unlock a hundred songs. We’ll finish with a very forgiving sing-along. Zero experience required.',
        credits: 1,
        location: 'Arts Hall · Band Room',
        date: dateAt(13, 17, 0),
        postedAt: hoursAgo(75),
        tags: ['Music', 'Beginner-friendly']
      }
    ];

    const plans = [
      {
        id: 'p-seed',
        listingId: 'seed-library',
        listingType: 'request',
        title: 'Set up the community seed library',
        category: 'garden',
        credits: 2,
        role: 'helper',
        counterpartId: 'rosa',
        date: dateAt(2, 10, 0),
        location: 'Riverside Library · Atrium',
        status: 'upcoming',
        createdAt: hoursAgo(46),
        threadId: 't-rosa'
      },
      {
        id: 'p-seed-done',
        listingId: 'seed-trays',
        listingType: 'request',
        title: 'Seed-starting trays for the spring bed',
        category: 'garden',
        credits: 1.5,
        role: 'helper',
        counterpartId: 'rosa',
        date: dateAt(-5, 10, 0),
        location: 'Maple Street Community Garden',
        status: 'completed',
        createdAt: hoursAgo(24 * 8),
        completedAt: dateAt(-5, 12, 0)
      }
    ];

    const threads = [
      {
        id: 't-rosa',
        counterpartId: 'rosa',
        planId: 'p-seed',
        unread: 1,
        messages: [
          {
            id: 'm-rosa-1',
            from: 'them',
            text: 'Hi Maya! Thanks so much for offering to help with the seed library. The cabinet arrives Thursday, so Saturday morning works perfectly.',
            at: hoursAgo(26)
          },
          {
            id: 'm-rosa-2',
            from: 'me',
            text: 'Happy to help! I’ll be there for 10. Should I bring anything?',
            at: hoursAgo(25)
          },
          {
            id: 'm-rosa-3',
            from: 'them',
            text: 'Just yourself. I’ll have the seed packets and a fresh pot of tea ready. See you then!',
            at: hoursAgo(2)
          }
        ]
      },
      {
        id: 't-dev',
        counterpartId: 'dev',
        planId: null,
        unread: 0,
        messages: [
          {
            id: 'm-dev-1',
            from: 'them',
            text: 'Hey Maya — if your laptop is still running slow, my Thursday 3pm slot at the Makerspace is open. Happy to take a look!',
            at: hoursAgo(50)
          },
          {
            id: 'm-dev-2',
            from: 'me',
            text: 'Thanks Dev! Let me check my lab schedule and get back to you today.',
            at: hoursAgo(49)
          }
        ]
      }
    ];

    const notifications = [
      {
        id: 'n-1',
        type: 'message',
        text: 'Rosa sent you a message about the seed library.',
        at: hoursAgo(2),
        read: false,
        target: 'messages',
        threadId: 't-rosa'
      },
      {
        id: 'n-2',
        type: 'reminder',
        text: 'Your seed library swap is coming up in 2 days.',
        at: hoursAgo(5),
        read: false,
        target: 'plans',
        tab: 'upcoming',
        planId: 'p-seed'
      },
      {
        id: 'n-3',
        type: 'view',
        text: 'Your bike tune-up post was viewed by 4 neighbors.',
        at: hoursAgo(22),
        read: true,
        target: 'plans',
        tab: 'posts'
      }
    ];

    const ledger = [
      {
        id: 'e-1',
        title: 'Welcome to CommonGround',
        amount: 2,
        kind: 'welcome',
        date: hoursAgo(24 * 30),
        icon: 'gift'
      },
      {
        id: 'e-2',
        title: 'Seed-starting trays for the spring bed',
        amount: 1.5,
        kind: 'earned',
        date: dateAt(-5, 12, 0),
        icon: 'leaf'
      },
      {
        id: 'e-3',
        title: 'Bike tune-up basics',
        amount: -1,
        kind: 'spent',
        date: hoursAgo(24 * 12),
        icon: 'swap'
      },
      {
        id: 'e-4',
        title: 'Grad school essay edit',
        amount: 1,
        kind: 'earned',
        date: hoursAgo(24 * 18),
        icon: 'book'
      }
    ];

    return {
      version: 1,
      user: maya,
      listings,
      plans,
      threads,
      notifications,
      saved: ['l-poster', 'l-reading'],
      ledger,
      communityHours: 212,
      communityGoal: 300,
      members: 148
    };
  }

  window.CG_DATA = {
    CATEGORIES,
    PEOPLE,
    buildSeedState,
    makeId,
    timeHelpers: { dateAt, hoursAgo, minutesAgo }
  };
})();
