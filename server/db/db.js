'use strict'
const Sequelize = require('sequelize')
const { assertValidPackageCreditCount } = require('./classPackageCreditCount')
const {
  assertValidSeriesRow,
  assertValidSlot,
  assertValidOccurrence,
  assertCreditCost,
} = require('../lib/classSchedule')

let tables = {}
let columns = {}

columns.users = {
  email: Sequelize.STRING,
  password: Sequelize.STRING,
  verified: {type: Sequelize.BOOLEAN, defaultValue: false},
  isAdmin: {type: Sequelize.BOOLEAN, defaultValue: false},
  verificationCode: Sequelize.STRING,
  name: Sequelize.STRING
  // Address FK
}

columns.trainingOptions = {
  fall: Sequelize.BOOLEAN,
  winter: Sequelize.BOOLEAN,
  spring: Sequelize.BOOLEAN,
  summer: Sequelize.BOOLEAN,
  youthAdult: Sequelize.BOOLEAN,
  dcv: Sequelize.BOOLEAN,
  balt: Sequelize.BOOLEAN,
  prep: Sequelize.BOOLEAN,
  ncs: Sequelize.BOOLEAN,
  cua: Sequelize.BOOLEAN,
  pg: Sequelize.BOOLEAN,
  pa: Sequelize.BOOLEAN
}

columns.athletes = {
  firstName: Sequelize.STRING,
  lastName: Sequelize.STRING,
  email: { type: Sequelize.STRING, unique: false },
  notifications: Sequelize.STRING,
  emergencyContactName: Sequelize.STRING,
  emergencyContactMDN: Sequelize.STRING,
  emergencyContactRelation: Sequelize.STRING,
  usatf: Sequelize.STRING,
  dob: Sequelize.STRING,
  gender: Sequelize.STRING,
  state: Sequelize.STRING,
  school: Sequelize.STRING,
  medConditions: Sequelize.TEXT
  // User FK

}

columns.eventAthletes = {
    firstName: Sequelize.STRING,
    lastName: Sequelize.STRING,
    email: {type: Sequelize.STRING, unique: false},
    dob: Sequelize.STRING,
    pr: Sequelize.FLOAT,
    team: Sequelize.STRING,
    usatf: Sequelize.STRING,
    emergencyContactName: Sequelize.STRING,
    emergencyContactMDN: Sequelize.STRING,
    emergencyContactRelation: Sequelize.STRING,
    gender: Sequelize.STRING,
    state: Sequelize.STRING,
    division: Sequelize.STRING,
    accomplishments: Sequelize.TEXT,
    dates: Sequelize.TEXT,
    age: Sequelize.INTEGER

}

columns.poles = {
  brand: Sequelize.STRING,
  feet: Sequelize.INTEGER,
  inches: {type: Sequelize.INTEGER, defaultValue: 0},
  weight: Sequelize.INTEGER,
  location: Sequelize.STRING,
  damaged: {type: Sequelize.BOOLEAN, defaultValue: false},
  missing: {type: Sequelize.BOOLEAN, defaultValue: false},
  needsTip: {type: Sequelize.BOOLEAN, defaultValue: false},
  broken: {type: Sequelize.BOOLEAN, defaultValue: false},
  note: Sequelize.TEXT,
  rented: {type: Sequelize.BOOLEAN, defaultValue: false}
}

columns.rentals = {
  expiration: Sequelize.DATE
}

columns.packages = {
  name: Sequelize.STRING,
  quarter: Sequelize.INTEGER,
  year: Sequelize.INTEGER,
  price: Sequelize.DOUBLE
}

columns.purchases = {
  // athleteFK, userFK
  quarter: Sequelize.STRING,
  group: Sequelize.STRING,
  facility: Sequelize.STRING,
  waiverSignatory: Sequelize.STRING,
  waiverDate: Sequelize.STRING,
  paymentId: Sequelize.STRING,
  payerId: Sequelize.STRING,
  size: Sequelize.STRING,
  month: Sequelize.STRING,
  strength: Sequelize.STRING,
  strengthFam: Sequelize.STRING,
  membership: Sequelize.STRING
}

columns.eventPurchases = {
    waiverSignatory: Sequelize.STRING,
    waiverDate: Sequelize.STRING,
    paymentId: Sequelize.STRING,
    payerId: Sequelize.STRING,
    athlete: Sequelize.STRING

}

columns.sites = {
  name: Sequelize.STRING,
  description: Sequelize.TEXT
  // Address FK
}

columns.discounts = {
  code: {type: Sequelize.STRING, unique: true},
  uses: Sequelize.INTEGER,
  type: Sequelize.STRING,
  amount: Sequelize.DOUBLE
}

columns.invites = {
  code: {type: Sequelize.STRING, unique: true},
  type: Sequelize.STRING,
  level: Sequelize.INTEGER
}

columns.addresses = {
  line1: Sequelize.STRING,
  line2: Sequelize.STRING,
  city: Sequelize.STRING,
  state: Sequelize.STRING,
  zip: Sequelize.STRING,
  country: Sequelize.STRING
}

columns.vaultAssociations = {
  name: { type: Sequelize.STRING, allowNull: false },
}

// Mobile app related tables
columns.athleteProfiles = {
  firstName: Sequelize.STRING,
  lastName: Sequelize.STRING,
  nationality: { type: Sequelize.STRING, defaultValue: 'US' },
  profileImage: Sequelize.STRING,
  backgroundImage: Sequelize.STRING,
  height: Sequelize.INTEGER, // Inches
  weight: Sequelize.INTEGER, // Pounds
  dob: Sequelize.STRING,
  gender: Sequelize.STRING,
  // If alwaysActiveOverride is true, the athlete profile will always be considered an active member.
  alwaysActiveOverride: { type: Sequelize.BOOLEAN, defaultValue: false, allowNull: false, }, //ALTER TABLE athleteProfiles CHANGE COLUMN isActiveMember alwaysActiveOverride BOOLEAN NOT NULL DEFAULT FALSE;
  userId: {
    type: Sequelize.INTEGER,
    allowNull: true,
    references: {
      model: tables.users,
      key: 'id',
    },
  },
  // ALTER TABLE athleteProfiles ADD COLUMN athleteId INT, ADD FOREIGN KEY (athleteId) REFERENCES athletes(id);
  athleteId: {
    type: Sequelize.INTEGER,
    allowNull: true,
    references: {
      model: tables.athletes,
      key: 'id',
    },
  },
  vaultAssociationId: {
    type: Sequelize.INTEGER,
    allowNull: true,
    references: {
      model: tables.VaultAssociations,
      key: 'id',
    },
  },
  worldAthleticsNumber: Sequelize.STRING,
}

columns.jumps = {
  id: {
    type: Sequelize.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  athleteProfileId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: tables.athleteProfiles, // Assumes `AthleteProfiles` table is already defined
      key: 'id',
    },
  },
  date: { type: Sequelize.DATE, allowNull: false, },
  // Flattened Hard Metrics
  setting: { type: Sequelize.ENUM('Practice', 'Meet'), allowNull: false, defaultValue: 'Practice' },
  focus: Sequelize.STRING,
  stepNum: { type: Sequelize.INTEGER, allowNull: false, },
  distanceInches: Sequelize.FLOAT,
  midMarkInches: Sequelize.FLOAT,
  targetTakeOffInches: Sequelize.FLOAT,
  actualTakeOffInches: Sequelize.FLOAT,
  spikes: { type: Sequelize.BOOLEAN, allowNull: true },
  poleId: Sequelize.INTEGER, // TODO: add to db, add relationship
  poleLengthInches: Sequelize.FLOAT,
  poleWeight: Sequelize.FLOAT,
  poleBrand: Sequelize.ENUM('UCS', 'Altius', 'Dynasty', 'ESSX', 'Nordic', 'Pacer', 'Sky Pole', 'KIDS', 'Other'),
  poleFlex: Sequelize.FLOAT,
  poleGripInches: Sequelize.FLOAT,
  heightIsBar: Sequelize.BOOLEAN,
  heightInches: Sequelize.FLOAT,
  standardsInches: Sequelize.FLOAT,
  heightResult: Sequelize.STRING,
  athleteHeightInches: Sequelize.FLOAT,
  athleteWeightPounds: Sequelize.FLOAT,

  // Meet Info
  facilitySetting: Sequelize.ENUM('Indoor', 'Outdoor'), // ALTER TABLE jumps ADD COLUMN facilitySetting ENUM('Indoor', 'Outdoor');
  meetType: Sequelize.STRING,
  division: Sequelize.STRING,
  placement: Sequelize.INTEGER,
  recordType: Sequelize.STRING, // comma-separated list of record type names (stored as "Type A, Type B")
  meetEventDetails: Sequelize.JSON, // Stores the rest of MeetInfo object as JSON since we probably don't need to query on these values

  // Other fields
  softMetrics: Sequelize.JSON, // Stores the SoftMetrics object as JSON since we probably don't need to query on these values
  notes: Sequelize.TEXT,
  videoLink: Sequelize.STRING,
  verified: { type: Sequelize.BOOLEAN, defaultValue: false, allowNull: false, },
  vaultAssociationId: {
    type: Sequelize.INTEGER,
    allowNull: true,
    references: {
      model: tables.VaultAssociations,
      key: 'id',
    },
  },
};

columns.personalRecords = {
  id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, },
  athleteProfileId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: tables.athleteProfiles,
      key: 'id',
    },
  },
  stepNum: { 
    type: Sequelize.INTEGER, 
    allowNull: false,
  },
  jumpId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: tables.jumps,
      key: 'id',
    },
  },
  // Denormalized from jumps; 0 = unassociated (see server/constants/vaultAssociations.js)
  vaultAssociationId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    defaultValue: 0,
  },
};

columns.favoriteJumps = {
  id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, },
  athleteProfileId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: tables.athleteProfiles,
      key: 'id',
    },
  },
  jumpId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: tables.jumps,
      key: 'id',
    },
  },
  stepNum: { 
    type: Sequelize.INTEGER, 
    allowNull: false,
  },
};

columns.favoriteDrills = {
  athleteProfileId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: tables.athleteProfiles,
      key: 'id',
    },
  },
  drillId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: tables.drills,
      key: 'id',
    },
    onDelete: 'CASCADE',
  },
  drillType: { 
    type: Sequelize.STRING, 
    allowNull: false,
  },
};

// Mobile Permissions
columns.roles = {
  roleName: {
    type: Sequelize.STRING,
    allowNull: false,
    unique: true,
  },
};

columns.permissions = {
  permissionName: {
    type: Sequelize.STRING,
    allowNull: false,
  },
  permissionKey: {
    type: Sequelize.STRING,
    allowNull: false,
    unique: true,
  },
  description: Sequelize.TEXT, // Explains what this permission is for
};

columns.role_permissions = {};

columns.user_roles = {};

columns.user_permissions = {};

// Refresh Tokens for mobile app
columns.mobileRefreshTokens = {
  token: {
    type: Sequelize.STRING,
    allowNull: false,
    unique: true,
  },
  userId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: tables.users,
      key: 'id',
    },
  },
  expiresAt: {
    type: Sequelize.DATE,
    allowNull: false,
  },
  isRevoked: {
    type: Sequelize.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
};

// Meet Data Types
columns.championshipTypes = {
  name: {
    type: Sequelize.STRING,
    allowNull: false,
    unique: true
  }
};

columns.divisionTypes = {
  name: {
    type: Sequelize.STRING,
    allowNull: false,
    unique: true
  }
};

columns.recordTypes = {
  name: {
    type: Sequelize.STRING, // TODO: maybe make this text for longer records
    allowNull: false,
    unique: true
  }
};

// Meet entities (facilities, organizations, meet names) — populated on jump verification
columns.facilities = {
  name: {
    type: Sequelize.STRING,
    allowNull: false,
    unique: true
  },
  address: {
    type: Sequelize.JSON,
    allowNull: true
  }
};

columns.hostingOrganizations = {
  name: {
    type: Sequelize.STRING,
    allowNull: false,
    unique: true
  }
};

columns.meetNames = {
  name: {
    type: Sequelize.STRING,
    allowNull: false,
    unique: true
  }
};

columns.drillTypes = {
  name: {
    type: Sequelize.STRING,
    allowNull: false,
    unique: true
  }
};

columns.drills = {
  athleteProfileId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: tables.athleteProfiles,
      key: 'id',
    },
  },
  date: { type: Sequelize.DATE, allowNull: false },
  drillType: {
    type: Sequelize.STRING,
    allowNull: false,
  },
  // Flattened run metrics
  runStepNum: Sequelize.INTEGER,
  runDistanceInches: Sequelize.FLOAT,
  targetTakeOffInches: Sequelize.FLOAT,
  actualTakeOffInches: Sequelize.FLOAT,
  spikes: { type: Sequelize.BOOLEAN, allowNull: true },
  // Flattened pole metrics
  poleId: {
    type: Sequelize.INTEGER,
    allowNull: true,
    references: {
      model: tables.poles,
      key: 'id',
    },
  },
  poleLengthInches: Sequelize.FLOAT,
  poleWeight: Sequelize.FLOAT,
  poleBrand: Sequelize.ENUM('UCS', 'Altius', 'Dynasty', 'ESSX', 'Nordic', 'Pacer', 'Sky Pole', 'KIDS', 'Other'),
  poleFlex: Sequelize.FLOAT,
  poleGripInches: Sequelize.FLOAT,
  // Flattened athlete stats
  athleteHeightInches: Sequelize.FLOAT,
  athleteWeightPounds: Sequelize.FLOAT,
  // JSON fields
  softMetrics: Sequelize.JSON,
  notes: Sequelize.TEXT,
  videoLink: Sequelize.STRING,
};

// Rejected Jumps
columns.rejectedJumps = {
  jumpId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    unique: true,
    references: {
      model: tables.jumps,
      key: 'id',
    },
    onDelete: 'CASCADE',
  },
  athleteProfileId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: tables.athleteProfiles,
      key: 'id',
    },
  },
  messageId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: tables.messages,
      key: 'id',
    },
  },
  rejectedBy: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: tables.athleteProfiles,
      key: 'id',
    },
  },
};

// Pending Images (profile/background uploads awaiting admin verify/reject)
columns.pendingImages = {
  athleteProfileId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: tables.athleteProfiles,
      key: 'id',
    },
    onDelete: 'CASCADE',
  },
  imageUrl: { type: Sequelize.STRING, allowNull: false },
  imageType: { type: Sequelize.STRING, allowNull: false }, // 'profile' | 'background'
  rejected: { type: Sequelize.BOOLEAN, defaultValue: false, allowNull: false },
  rejectionMessage: { type: Sequelize.TEXT, allowNull: true },
};

// Pending log videos (jump/drill uploads awaiting admin verify/reject)
columns.pendingLogVideos = {
  athleteProfileId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: tables.athleteProfiles,
      key: 'id',
    },
    onDelete: 'CASCADE',
  },
  videoUrl: { type: Sequelize.STRING, allowNull: false },
  entityKind: { type: Sequelize.STRING, allowNull: false }, // 'jump' | 'drill'
  jumpId: {
    type: Sequelize.INTEGER,
    allowNull: true,
    references: {
      model: tables.jumps,
      key: 'id',
    },
    onDelete: 'SET NULL',
  },
  drillId: {
    type: Sequelize.INTEGER,
    allowNull: true,
    references: {
      model: tables.drills,
      key: 'id',
    },
    onDelete: 'SET NULL',
  },
};

// User Devices for Push Notifications
columns.userDevices = {
  userId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: tables.users,
      key: 'id',
    },
  },
  expoPushToken: {
    type: Sequelize.STRING,
    allowNull: false,
    unique: true, // Ensure no duplicate tokens
  },
  deviceInfo: {
    type: Sequelize.JSON, // Store device details like model, OS version, etc.
    allowNull: true,
  },
  isActive: {
    type: Sequelize.BOOLEAN,
    defaultValue: true,
    allowNull: false,
  },
  lastUsed: {
    type: Sequelize.DATE,
    defaultValue: Sequelize.NOW,
    allowNull: false,
  },
};

// Mobile Messages Infrastructure
columns.conversations = {
  id: {
    type: Sequelize.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  name: {
    type: Sequelize.STRING,
    allowNull: true, // null for direct messages
  },
  type: {
    type: Sequelize.ENUM('direct', 'group', 'announcement_all', 'announcement_active'),
    allowNull: false,
  },
  createdBy: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: tables.athleteProfiles,
      key: 'id',
    },
  },
  imageUrl: { //ALTER TABLE conversations ADD COLUMN imageUrl VARCHAR(255) NULL AFTER createdBy;
    type: Sequelize.STRING,
    allowNull: true, // null means use default logic (profile image for direct, no image for groups)
  },
  // Set only on an athlete's Notifications thread. schema.sync() does not add this
  // to an existing conversations table. See migrations/class-reservation.sql.
  noticesForAthleteProfileId: {
    type: Sequelize.INTEGER,
    allowNull: true,
    unique: true,
    references: {
      model: tables.athleteProfiles,
      key: 'id',
    },
    onUpdate: 'CASCADE',
    onDelete: 'SET NULL',
  },
  settings: {
    type: Sequelize.JSON,
    allowNull: false,
    defaultValue: {
      canSendMessages: true,
      canReact: true,
    },
  },
  isActive: {
    type: Sequelize.BOOLEAN,
    allowNull: false,
    defaultValue: true,
  },
};

columns.conversationParticipants = {
  conversationId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: tables.conversations,
      key: 'id',
    },
  },
  athleteProfileId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: tables.athleteProfiles,
      key: 'id',
    },
  },
  role: {
    type: Sequelize.ENUM('admin', 'member', 'readonly'),
    allowNull: false,
    defaultValue: 'member',
  },
  joinedAt: {
    type: Sequelize.DATE,
    allowNull: false,
    defaultValue: Sequelize.NOW,
  },
  lastReadAt: {
    type: Sequelize.DATE,
    allowNull: true,
  },
};

columns.messages = {
  id: {
    type: Sequelize.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  conversationId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: tables.conversations,
      key: 'id',
    },
  },
  senderId: {
    type: Sequelize.INTEGER,
    allowNull: false,
    references: {
      model: tables.athleteProfiles,
      key: 'id',
    },
  },
  parentMessageId: { // For replies and reactions
    type: Sequelize.INTEGER,
    allowNull: true,
    references: {
      model: tables.messages,
      key: 'id',
    },
  },
  type: {
    type: Sequelize.ENUM('text', 'reaction', 'system', 'attachment'),
    allowNull: false,
    defaultValue: 'text',
  },
  content: {
    type: Sequelize.TEXT,
    allowNull: true, // null for reactions
  },
  attachments: {
    type: Sequelize.JSON,
    allowNull: true,
  },
  deletedAt: {
    type: Sequelize.DATE,
    allowNull: true,
  },
};

// App-wide pin order for conversation list (one row per pinned conversation)
columns.globalConversationPins = {
  conversationId: {
    type: Sequelize.INTEGER,
    primaryKey: true,
    allowNull: false,
    references: {
      model: tables.conversations,
      key: 'id',
    },
    onUpdate: 'CASCADE',
    onDelete: 'CASCADE',
  },
  sortIndex: {
    type: Sequelize.INTEGER,
    allowNull: false,
  },
};

// Class reservation catalog. Null creditCount means unlimited.
columns.classPackages = {
  name: { type: Sequelize.STRING, allowNull: false },
  price: { type: Sequelize.DECIMAL(10, 2), allowNull: false },
  audience: { type: Sequelize.STRING, allowNull: false },
  creditCount: {
    type: Sequelize.INTEGER,
    allowNull: true,
    validate: {
      unlimitedOrAtLeastOne(value) {
        assertValidPackageCreditCount(value);
      },
    },
  },
  inviteLevel: { type: Sequelize.INTEGER, allowNull: true },
  active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
  sortOrder: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
};

// One row per website purchase or staff credit adjustment. quantity is immutable.
columns.creditGrants = {
  athleteId: { type: Sequelize.INTEGER, allowNull: false },
  classPackageId: { type: Sequelize.INTEGER, allowNull: true },
  purchaseId: { type: Sequelize.INTEGER, allowNull: true },
  source: { type: Sequelize.STRING, allowNull: false },
  label: { type: Sequelize.STRING, allowNull: false },
  quantity: { type: Sequelize.INTEGER, allowNull: true },
  startsAt: { type: Sequelize.DATE, allowNull: true },
  expiresAt: { type: Sequelize.DATE, allowNull: true },
  originalExpiresAt: { type: Sequelize.DATE, allowNull: true },
  createdByUserId: { type: Sequelize.INTEGER, allowNull: true },
};

// Single row (id = 1). Flipped in the database; there is no admin screen.
columns.registrationSettings = {
  useClassPackageCatalog: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
};

// Form payload saved before PayPal captures. status is pending, captured, or completed.
// schema.sync() creates this table. Captured means PayPal has the money and the purchase
// write has not finished; a retry of the same payment id completes it.
columns.registrationCheckouts = {
  userId: { type: Sequelize.INTEGER, allowNull: true },
  // registration, event_registration, compete, pole_quarterly, or pole_48h.
  // schema.sync() does not add this column to a table that already exists.
  flow: { type: Sequelize.STRING, allowNull: false, defaultValue: 'registration' },
  status: { type: Sequelize.STRING, allowNull: false },
  paypalPaymentId: { type: Sequelize.STRING, allowNull: true },
  amount: { type: Sequelize.STRING, allowNull: false },
  payload: { type: Sequelize.TEXT, allowNull: false },
  purchaseId: { type: Sequelize.INTEGER, allowNull: true },
};

// Catalog of athlete groups a class can allow. Seeded separately from startup.
columns.trainingGroups = {
  key: { type: Sequelize.STRING, allowNull: false, unique: true },
  label: { type: Sequelize.STRING, allowNull: false },
};

// Repeating template. One-off classes use startTime/endTime and repeats = false.
columns.classSeries = {
  title: { type: Sequelize.STRING, allowNull: false },
  description: { type: Sequelize.TEXT, allowNull: true },
  location: { type: Sequelize.STRING, allowNull: true },
  locationAddress: { type: Sequelize.JSON, allowNull: true },
  startsOn: { type: Sequelize.DATEONLY, allowNull: false },
  repeats: { type: Sequelize.BOOLEAN, allowNull: false },
  endsOn: { type: Sequelize.DATEONLY, allowNull: true },
  startTime: { type: Sequelize.TIME, allowNull: true },
  endTime: { type: Sequelize.TIME, allowNull: true },
  visible: { type: Sequelize.BOOLEAN, allowNull: false },
  isReservable: { type: Sequelize.BOOLEAN, allowNull: false },
  capacity: { type: Sequelize.INTEGER, allowNull: false },
  creditCost: {
    type: Sequelize.INTEGER,
    allowNull: false,
    validate: {
      creditCost(value) {
        assertCreditCost(value);
      },
    },
  },
  dollarCost: { type: Sequelize.DECIMAL(10, 2), allowNull: true },
  minAge: { type: Sequelize.INTEGER, allowNull: true },
  maxAge: { type: Sequelize.INTEGER, allowNull: true },
  reservationCutoffMinutes: { type: Sequelize.INTEGER, allowNull: false },
  cancellationCutoffMinutes: { type: Sequelize.INTEGER, allowNull: false },
  color: { type: Sequelize.STRING, allowNull: true },
  note: { type: Sequelize.TEXT, allowNull: true },
  notifyCoachOnReserve: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
  canceledAt: { type: Sequelize.DATE, allowNull: true },
  deletedAt: { type: Sequelize.DATE, allowNull: true },
  createdByUserId: { type: Sequelize.INTEGER, allowNull: true },
};

columns.classSeriesSlots = {
  classSeriesId: { type: Sequelize.INTEGER, allowNull: false },
  weekday: { type: Sequelize.INTEGER, allowNull: false },
  startTime: { type: Sequelize.TIME, allowNull: false },
  endTime: { type: Sequelize.TIME, allowNull: false },
  location: { type: Sequelize.STRING, allowNull: true },
  locationAddress: { type: Sequelize.JSON, allowNull: true },
};

columns.classSeriesTrainingGroups = {
  classSeriesId: { type: Sequelize.INTEGER, allowNull: false },
  trainingGroupId: { type: Sequelize.INTEGER, allowNull: false },
};

// Groups on an athlete profile. Many groups per profile. No single trainingGroup column.
columns.athleteProfileTrainingGroups = {
  athleteProfileId: { type: Sequelize.INTEGER, allowNull: false },
  trainingGroupId: { type: Sequelize.INTEGER, allowNull: false },
};

// A date that differs from the series. Scalar differences live in overrides.
columns.classOccurrences = {
  classSeriesId: { type: Sequelize.INTEGER, allowNull: false },
  occursOn: { type: Sequelize.DATEONLY, allowNull: false },
  status: { type: Sequelize.STRING, allowNull: true },
  deletedAt: { type: Sequelize.DATE, allowNull: true },
  rescheduledFrom: { type: Sequelize.DATEONLY, allowNull: true },
  overrides: { type: Sequelize.JSON, allowNull: true },
  overrideCoaches: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
  overrideGroups: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
};

// Groups for one date that should not inherit the series list. Used only when that occurrence sets overrideGroups.
columns.classOccurrenceTrainingGroups = {
  classOccurrenceId: { type: Sequelize.INTEGER, allowNull: false },
  trainingGroupId: { type: Sequelize.INTEGER, allowNull: false },
};

// Coaches for the series. A coach is an athlete profile, and a series can have more than one.
columns.classSeriesCoaches = {
  classSeriesId: { type: Sequelize.INTEGER, allowNull: false },
  athleteProfileId: { type: Sequelize.INTEGER, allowNull: false },
};

// Coaches for one date that should not inherit the series list. Used only when that occurrence sets overrideCoaches.
columns.classOccurrenceCoaches = {
  classOccurrenceId: { type: Sequelize.INTEGER, allowNull: false },
  athleteProfileId: { type: Sequelize.INTEGER, allowNull: false },
};

// One group conversation for one series and one date. schema.sync() creates
// this table. A class date is the series plus the day, so it is not a column
// on conversations.
columns.classConversations = {
  classSeriesId: { type: Sequelize.INTEGER, allowNull: false },
  occursOn: { type: Sequelize.DATEONLY, allowNull: false },
  conversationId: { type: Sequelize.INTEGER, allowNull: false },
};

// One signup for one profile, one series, and one date. Not tied to classOccurrences.
// checkedInAt null means reserved and not present. walkIn is a signup created at
// check-in. schema.sync() does not add columns to an existing table.
columns.classReservations = {
  athleteProfileId: { type: Sequelize.INTEGER, allowNull: false },
  classSeriesId: { type: Sequelize.INTEGER, allowNull: false },
  occursOn: { type: Sequelize.DATEONLY, allowNull: false },
  note: { type: Sequelize.TEXT, allowNull: true },
  paymentStatus: { type: Sequelize.STRING, allowNull: true },
  checkedInAt: { type: Sequelize.DATE, allowNull: true },
  walkIn: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
};

// Tap-time split of a reservation across grants. quantity on the grant does not change.
columns.creditAllocations = {
  reservationId: { type: Sequelize.INTEGER, allowNull: false },
  creditGrantId: { type: Sequelize.INTEGER, allowNull: false },
  amount: { type: Sequelize.INTEGER, allowNull: false },
  holding: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
};

const syncTables = (schema, force) => {
  force = !!force

  tables.Users = schema.define('user', columns.users)
  tables.Athletes = schema.define('athlete', columns.athletes)
  tables.Poles = schema.define('pole', columns.poles)
  tables.Packages = schema.define('package', columns.packages)
  tables.Rentals = schema.define('rental', columns.rentals)
  tables.Purchases = schema.define('purchase', columns.purchases)
  tables.Sites = schema.define('site', columns.sites)
  tables.Discounts = schema.define('discount', columns.discounts)
  tables.Invites = schema.define('invite', columns.invites)
  tables.Addresses = schema.define('address', columns.addresses)
  tables.TrainingOptions = schema.define('trainingOptions', columns.trainingOptions)
  tables.EventAthletes = schema.define('eventAthlete', columns.eventAthletes)
  tables.EventPurchases = schema.define('eventPurchase', columns.eventPurchases)

  // Vault associations (must be defined before AthleteProfiles and Jumps)
  tables.VaultAssociations = schema.define('vaultAssociation', columns.vaultAssociations);

  // Mobile app specific
  tables.AthleteProfiles = schema.define('athleteProfile', columns.athleteProfiles);
  tables.Jumps = schema.define('jump', columns.jumps);
  tables.PersonalRecords = schema.define('personalRecord', columns.personalRecords, {
    indexes: [
      {
        unique: true,
        fields: ['athleteProfileId', 'stepNum', 'vaultAssociationId'],
        name: 'unique_step_vault_per_athlete'
      }
    ]
  }); // UNIQUE (athleteProfileId, stepNum, vaultAssociationId); see migrations/personal-records-vault-association.sql

  tables.FavoriteJumps = schema.define('favoriteJump', columns.favoriteJumps, {
    indexes: [
      {
        unique: true,
        fields: ['athleteProfileId', 'stepNum'],
        name: 'unique_favorite_step_per_athlete'
      }
    ]
  });

  tables.FavoriteDrills = schema.define('favoriteDrill', columns.favoriteDrills, {
    indexes: [
      {
        unique: true,
        fields: ['athleteProfileId', 'drillType'],
        name: 'unique_favorite_drill_type_per_athlete'
      }
    ]
  });

  // User Devices table
  tables.UserDevices = schema.define('userDevice', columns.userDevices, {
    indexes: [
      {
        fields: ['userId', 'isActive'],
        name: 'user_devices_user_active'
      },
      {
        fields: ['expoPushToken'],
        unique: true,
        name: 'user_devices_token_unique'
      },
      {
        fields: ['lastUsed'],
        name: 'user_devices_last_used'
      }
    ]
  });

  // Messaging tables
  tables.Conversations = schema.define('conversation', columns.conversations, {
    indexes: [
      {
        fields: ['createdBy', 'isActive'],
        name: 'conversations_creator_active'
      }
    ]
  });

  tables.ConversationParticipants = schema.define('conversationParticipant', columns.conversationParticipants, {
    indexes: [
      {
        fields: ['conversationId', 'athleteProfileId'],
        unique: true,
        name: 'unique_conversation_participant'
      },
      {
        fields: ['athleteProfileId', 'lastReadAt'],
        name: 'participant_last_read'
      }
    ]
  });

  tables.Messages = schema.define('message', columns.messages, {
    indexes: [
      {
        fields: ['conversationId', 'createdAt'],
        name: 'messages_conversation_created'
      },
      {
        fields: ['parentMessageId'],
        name: 'messages_parent'
      },
      {
        fields: ['senderId', 'createdAt'],
        name: 'messages_sender_created'
      }
    ]
  });

  tables.GlobalConversationPins = schema.define('globalConversationPin', columns.globalConversationPins, {
    indexes: [
      {
        fields: ['sortIndex'],
        name: 'global_conversation_pins_sort'
      }
    ]
  });

  // Mobile app permissions
  tables.Roles = schema.define('role', columns.roles);
  tables.Permissions = schema.define('permission', columns.permissions);
  tables.Role_Permissions = schema.define('role_permission', columns.role_permissions);
  tables.User_Roles = schema.define('user_role', columns.user_roles);
  tables.User_Permissions = schema.define('user_permission', columns.user_permissions);
  tables.MobileRefreshTokens = schema.define('mobileRefreshToken', columns.mobileRefreshTokens, {
    indexes: [
      {
        fields: ['token'],
        unique: true,
        name: 'mobile_refresh_tokens_token_unique'
      },
      {
        fields: ['userId', 'isRevoked'],
        name: 'mobile_refresh_tokens_user_revoked'
      },
      {
        fields: ['expiresAt'],
        name: 'mobile_refresh_tokens_expires'
      }
    ]
  });

  // Meet Data Types
  tables.ChampionshipTypes = schema.define('championshipType', columns.championshipTypes);
  tables.DivisionTypes = schema.define('divisionType', columns.divisionTypes);
  tables.RecordTypes = schema.define('recordType', columns.recordTypes);
  tables.Facilities = schema.define('facility', columns.facilities);
  tables.HostingOrganizations = schema.define('hostingOrganization', columns.hostingOrganizations);
  tables.MeetNames = schema.define('meetName', columns.meetNames);
  tables.DrillTypes = schema.define('drillType', columns.drillTypes);
  tables.Drills = schema.define('drill', columns.drills);

  // Rejected Jumps
  tables.RejectedJumps = schema.define('rejectedJump', columns.rejectedJumps, {
    indexes: [
      {
        fields: ['jumpId'],
        unique: true,
        name: 'rejected_jumps_jump_unique'
      },
      {
        fields: ['athleteProfileId'],
        name: 'rejected_jumps_athlete'
      }
    ]
  });

  // Pending Images (profile/background awaiting verify/reject)
  tables.PendingImages = schema.define('pendingImage', columns.pendingImages, {
    indexes: [
      {
        fields: ['athleteProfileId', 'imageType'],
        name: 'pending_images_profile_type'
      },
      {
        fields: ['rejected'],
        name: 'pending_images_rejected'
      }
    ]
  });

  // Pending log videos (jump/drill video awaiting verify)
  tables.PendingLogVideos = schema.define('pendingLogVideo', columns.pendingLogVideos, {
    indexes: [
      {
        fields: ['athleteProfileId'],
        name: 'pending_log_videos_athlete',
      },
      {
        fields: ['jumpId'],
        name: 'pending_log_videos_jump',
      },
      {
        fields: ['drillId'],
        name: 'pending_log_videos_drill',
      },
    ],
  });

  tables.ClassPackages = schema.define('classPackage', columns.classPackages);
  tables.CreditGrants = schema.define('creditGrant', columns.creditGrants, {
    indexes: [
      {
        fields: ['athleteId'],
        name: 'credit_grants_athlete',
      },
      {
        fields: ['purchaseId'],
        unique: true,
        name: 'credit_grants_purchase_unique',
      },
    ],
  });
  tables.RegistrationSettings = schema.define('registrationSetting', columns.registrationSettings);
  tables.RegistrationCheckouts = schema.define('registrationCheckout', columns.registrationCheckouts, {
    indexes: [
      {
        fields: ['paypalPaymentId'],
        unique: true,
        name: 'registration_checkouts_payment_unique',
      },
      {
        fields: ['userId'],
        name: 'registration_checkouts_user',
      },
    ],
  });

  tables.TrainingGroups = schema.define('trainingGroup', columns.trainingGroups, {
    tableName: 'trainingGroups',
  });
  tables.ClassSeries = schema.define('classSeries', columns.classSeries, {
    tableName: 'classSeries',
    validate: {
      seriesRow() {
        assertValidSeriesRow(this);
      },
    },
  });
  tables.ClassSeriesSlots = schema.define('classSeriesSlot', columns.classSeriesSlots, {
    tableName: 'classSeriesSlots',
    validate: {
      slotRow() {
        assertValidSlot(this);
      },
    },
    indexes: [
      {
        unique: true,
        fields: ['classSeriesId', 'weekday'],
        name: 'class_series_slots_weekday',
      },
    ],
  });
  tables.ClassSeriesTrainingGroups = schema.define('classSeriesTrainingGroup', columns.classSeriesTrainingGroups, {
    tableName: 'classSeriesTrainingGroups',
    indexes: [
      {
        unique: true,
        fields: ['classSeriesId', 'trainingGroupId'],
        name: 'class_series_training_groups',
      },
    ],
  });
  tables.AthleteProfileTrainingGroups = schema.define('athleteProfileTrainingGroup', columns.athleteProfileTrainingGroups, {
    tableName: 'athleteProfileTrainingGroups',
    indexes: [
      {
        unique: true,
        fields: ['athleteProfileId', 'trainingGroupId'],
        name: 'athlete_profile_training_groups',
      },
    ],
  });
  tables.ClassOccurrences = schema.define('classOccurrence', columns.classOccurrences, {
    tableName: 'classOccurrences',
    validate: {
      occurrenceRow() {
        assertValidOccurrence(this);
      },
    },
    indexes: [
      {
        unique: true,
        fields: ['classSeriesId', 'occursOn'],
        name: 'class_occurrences_series_date',
      },
      {
        unique: true,
        fields: ['classSeriesId', 'rescheduledFrom'],
        name: 'class_occurrences_series_from',
      },
    ],
  });
  tables.ClassOccurrenceTrainingGroups = schema.define('classOccurrenceTrainingGroup', columns.classOccurrenceTrainingGroups, {
    tableName: 'classOccurrenceTrainingGroups',
    indexes: [
      {
        unique: true,
        fields: ['classOccurrenceId', 'trainingGroupId'],
        name: 'class_occurrence_training_groups',
      },
    ],
  });
  tables.ClassSeriesCoaches = schema.define('classSeriesCoach', columns.classSeriesCoaches, {
    tableName: 'classSeriesCoaches',
    indexes: [
      {
        unique: true,
        fields: ['classSeriesId', 'athleteProfileId'],
        name: 'class_series_coaches_profile',
      },
    ],
  });
  tables.ClassOccurrenceCoaches = schema.define('classOccurrenceCoach', columns.classOccurrenceCoaches, {
    tableName: 'classOccurrenceCoaches',
    indexes: [
      {
        unique: true,
        fields: ['classOccurrenceId', 'athleteProfileId'],
        name: 'class_occurrence_coaches_profile',
      },
    ],
  });
  tables.ClassConversations = schema.define('classConversation', columns.classConversations, {
    tableName: 'classConversations',
    indexes: [
      {
        unique: true,
        fields: ['classSeriesId', 'occursOn'],
        name: 'class_conversations_series_date',
      },
      {
        unique: true,
        fields: ['conversationId'],
        name: 'class_conversations_conversation',
      },
    ],
  });
  tables.ClassReservations = schema.define('classReservation', columns.classReservations, {
    tableName: 'classReservations',
    indexes: [
      {
        unique: true,
        fields: ['athleteProfileId', 'classSeriesId', 'occursOn'],
        name: 'class_reservations_profile_series_date',
      },
      {
        fields: ['classSeriesId', 'occursOn'],
        name: 'class_reservations_series_date',
      },
    ],
  });
  tables.CreditAllocations = schema.define('creditAllocation', columns.creditAllocations, {
    tableName: 'creditAllocations',
    indexes: [
      {
        fields: ['reservationId'],
        name: 'credit_allocations_reservation',
      },
      {
        fields: ['creditGrantId'],
        name: 'credit_allocations_grant',
      },
    ],
  });

  // Associations
  tables.Users.belongsTo(tables.Addresses, {as: 'address'})

  tables.Sites.belongsTo(tables.Sites, {as: 'address'})

  tables.Athletes.belongsTo(tables.Users, {as: 'user'})
  tables.Users.hasMany(tables.Athletes, {as: 'athletes', foreignKey: 'userId'})

  tables.Rentals.belongsTo(tables.Athletes, {as: 'athlete'})
  tables.Rentals.belongsTo(tables.Poles, {as: 'pole'})

  tables.Purchases.belongsTo(tables.Users, {as: 'user'})
  tables.Purchases.belongsTo(tables.Athletes, {as: 'athlete'})

  tables.Discounts.belongsTo(tables.Users, {as: 'user'})
  tables.Discounts.belongsTo(tables.Packages, {as: 'package'})
  tables.Discounts.belongsTo(tables.Rentals, {as: 'rental'})

  // Mobile app related
  tables.AthleteProfiles.belongsTo(tables.Users, { as: 'user' }) // Puts a userId column in AthleteProfiles, each profile "belongs" to a User
  tables.Users.hasMany(tables.AthleteProfiles, { as: 'athleteProfiles', foreignKey: 'userId' }) // Each User "has many" AthleteProfiles somewhere in the DB (only one for now though)

  tables.AthleteProfiles.belongsTo(tables.Athletes, { as: 'athlete', foreignKey: 'athleteId' })
  tables.Athletes.hasOne(tables.AthleteProfiles, { as: 'athleteProfile', foreignKey: 'athleteId' })

  tables.Jumps.belongsTo(tables.AthleteProfiles, { as: 'athleteProfile', foreignKey: 'athleteProfileId' })
  tables.AthleteProfiles.hasMany(tables.Jumps, { as: 'jumps', foreignKey: 'athleteProfileId' })

  tables.VaultAssociations.hasMany(tables.AthleteProfiles, { foreignKey: 'vaultAssociationId' })
  tables.AthleteProfiles.belongsTo(tables.VaultAssociations, { as: 'vaultAssociation', foreignKey: 'vaultAssociationId' })
  tables.VaultAssociations.hasMany(tables.Jumps, { foreignKey: 'vaultAssociationId' })
  tables.Jumps.belongsTo(tables.VaultAssociations, { as: 'vaultAssociation', foreignKey: 'vaultAssociationId' })

  // A jump can only have one personal record, or none. A PR has to have at exactly 1 jump
  tables.PersonalRecords.belongsTo(tables.Jumps, { as: 'jump', foreignKey: 'jumpId' })
  tables.Jumps.hasOne(tables.PersonalRecords, { as: 'personalRecord', foreignKey: 'jumpId' }) // There may or may not a PR for a jump.

  tables.PersonalRecords.belongsTo(tables.AthleteProfiles, { as: 'athleteProfile', foreignKey: 'athleteProfileId' })
  tables.AthleteProfiles.hasMany(tables.PersonalRecords, { as: 'personalRecords', foreignKey: 'athleteProfileId' })

  // Favorite jumps associations
  tables.FavoriteJumps.belongsTo(tables.AthleteProfiles, { as: 'athleteProfile', foreignKey: 'athleteProfileId' })
  tables.AthleteProfiles.hasMany(tables.FavoriteJumps, { as: 'favoriteJumps', foreignKey: 'athleteProfileId' })

  tables.FavoriteJumps.belongsTo(tables.Jumps, { as: 'jump', foreignKey: 'jumpId' })
  tables.Jumps.hasOne(tables.FavoriteJumps, { as: 'favoriteJump', foreignKey: 'jumpId' })

  // Favorite drills associations
  tables.FavoriteDrills.belongsTo(tables.AthleteProfiles, { as: 'athleteProfile', foreignKey: 'athleteProfileId' })
  tables.AthleteProfiles.hasMany(tables.FavoriteDrills, { as: 'favoriteDrills', foreignKey: 'athleteProfileId' })

  tables.FavoriteDrills.belongsTo(tables.Drills, { as: 'drill', foreignKey: 'drillId' })
  tables.Drills.hasOne(tables.FavoriteDrills, { as: 'favoriteDrill', foreignKey: 'drillId' })

  // Mobile App permissions
  tables.Users.belongsToMany(tables.Roles, { through: tables.User_Roles, foreignKey: 'userId' });
  tables.Roles.belongsToMany(tables.Users, { through: tables.User_Roles, foreignKey: 'roleId' });

  tables.Roles.belongsToMany(tables.Permissions, { through: tables.Role_Permissions, foreignKey: 'roleId' });
  tables.Permissions.belongsToMany(tables.Roles, { through: tables.Role_Permissions, foreignKey: 'permissionId' });

  tables.Users.belongsToMany(tables.Permissions, { through: tables.User_Permissions, foreignKey: 'userId' });
  tables.Permissions.belongsToMany(tables.Users, { through: tables.User_Permissions, foreignKey: 'permissionId' });

  tables.User_Roles.belongsTo(tables.Users, { foreignKey: 'userId' });
  tables.User_Roles.belongsTo(tables.Roles, { foreignKey: 'roleId' });

  tables.Role_Permissions.belongsTo(tables.Roles, { foreignKey: 'roleId' });
  tables.Role_Permissions.belongsTo(tables.Permissions, { foreignKey: 'permissionId' });

  tables.User_Permissions.belongsTo(tables.Users, { foreignKey: 'userId' });
  tables.User_Permissions.belongsTo(tables.Permissions, { foreignKey: 'permissionId' });

  // Refresh token associations
  tables.MobileRefreshTokens.belongsTo(tables.Users, { foreignKey: 'userId' });
  tables.Users.hasMany(tables.MobileRefreshTokens, { foreignKey: 'userId' });

  // User Devices associations
  tables.UserDevices.belongsTo(tables.Users, { as: 'user', foreignKey: 'userId' });
  tables.Users.hasMany(tables.UserDevices, { as: 'devices', foreignKey: 'userId' });

  // Drill associations
  tables.Drills.belongsTo(tables.AthleteProfiles, { as: 'athleteProfile', foreignKey: 'athleteProfileId' });
  tables.AthleteProfiles.hasMany(tables.Drills, { as: 'drills', foreignKey: 'athleteProfileId' });

  tables.Drills.belongsTo(tables.Poles, { as: 'pole', foreignKey: 'poleId' });
  tables.Poles.hasMany(tables.Drills, { as: 'drills', foreignKey: 'poleId' });

  // Messaging associations
  tables.Conversations.belongsTo(tables.AthleteProfiles, { as: 'creator', foreignKey: 'createdBy' });
  tables.AthleteProfiles.hasMany(tables.Conversations, { as: 'createdConversations', foreignKey: 'createdBy' });

  tables.Conversations.belongsTo(tables.AthleteProfiles, {
    as: 'noticesForAthlete',
    foreignKey: 'noticesForAthleteProfileId',
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE',
  });
  tables.AthleteProfiles.hasOne(tables.Conversations, {
    as: 'notificationsConversation',
    foreignKey: 'noticesForAthleteProfileId',
  });

  tables.ConversationParticipants.belongsTo(tables.Conversations, { as: 'conversation', foreignKey: 'conversationId' });
  tables.Conversations.hasMany(tables.ConversationParticipants, { as: 'participants', foreignKey: 'conversationId' });

  tables.ConversationParticipants.belongsTo(tables.AthleteProfiles, { as: 'athleteProfile', foreignKey: 'athleteProfileId' });
  tables.AthleteProfiles.hasMany(tables.ConversationParticipants, { as: 'conversationMemberships', foreignKey: 'athleteProfileId' });

  tables.Messages.belongsTo(tables.Conversations, { as: 'conversation', foreignKey: 'conversationId' });
  tables.Conversations.hasMany(tables.Messages, { as: 'messages', foreignKey: 'conversationId' });

  tables.GlobalConversationPins.belongsTo(tables.Conversations, { as: 'conversation', foreignKey: 'conversationId' });
  tables.Conversations.hasOne(tables.GlobalConversationPins, { as: 'globalPin', foreignKey: 'conversationId' });

  tables.Messages.belongsTo(tables.AthleteProfiles, { as: 'sender', foreignKey: 'senderId' });
  tables.AthleteProfiles.hasMany(tables.Messages, { as: 'sentMessages', foreignKey: 'senderId' });

  tables.Messages.belongsTo(tables.Messages, { as: 'parentMessage', foreignKey: 'parentMessageId' });
  tables.Messages.hasMany(tables.Messages, { as: 'replies', foreignKey: 'parentMessageId' });

  // Rejected Jumps associations
  tables.RejectedJumps.belongsTo(tables.Jumps, { as: 'jump', foreignKey: 'jumpId' });
  tables.Jumps.hasOne(tables.RejectedJumps, { as: 'rejection', foreignKey: 'jumpId' });

  tables.RejectedJumps.belongsTo(tables.AthleteProfiles, { as: 'athleteProfile', foreignKey: 'athleteProfileId' });
  tables.AthleteProfiles.hasMany(tables.RejectedJumps, { as: 'rejectedJumps', foreignKey: 'athleteProfileId' });

  tables.RejectedJumps.belongsTo(tables.AthleteProfiles, { as: 'rejector', foreignKey: 'rejectedBy' });
  tables.AthleteProfiles.hasMany(tables.RejectedJumps, { as: 'rejectedOthersJumps', foreignKey: 'rejectedBy' });

  tables.RejectedJumps.belongsTo(tables.Messages, { as: 'message', foreignKey: 'messageId' });
  tables.Messages.hasOne(tables.RejectedJumps, { as: 'jumpRejection', foreignKey: 'messageId' });

  tables.PendingImages.belongsTo(tables.AthleteProfiles, { as: 'athleteProfile', foreignKey: 'athleteProfileId' });
  tables.AthleteProfiles.hasMany(tables.PendingImages, { as: 'pendingImages', foreignKey: 'athleteProfileId' });

  tables.PendingLogVideos.belongsTo(tables.AthleteProfiles, { as: 'athleteProfile', foreignKey: 'athleteProfileId' });
  tables.AthleteProfiles.hasMany(tables.PendingLogVideos, { as: 'pendingLogVideos', foreignKey: 'athleteProfileId' });

  tables.PendingLogVideos.belongsTo(tables.Jumps, { as: 'jump', foreignKey: 'jumpId' });
  tables.Jumps.hasOne(tables.PendingLogVideos, { as: 'pendingLogVideo', foreignKey: 'jumpId' });

  tables.PendingLogVideos.belongsTo(tables.Drills, { as: 'drill', foreignKey: 'drillId' });
  tables.Drills.hasOne(tables.PendingLogVideos, { as: 'pendingLogVideo', foreignKey: 'drillId' });

  // Class reservation credits. onDelete is set on belongsTo first so the inverse association does not replace it.
  tables.CreditGrants.belongsTo(tables.Athletes, {
    as: 'athlete',
    foreignKey: 'athleteId',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });
  tables.Athletes.hasMany(tables.CreditGrants, { as: 'creditGrants', foreignKey: 'athleteId' });

  tables.CreditGrants.belongsTo(tables.ClassPackages, {
    as: 'classPackage',
    foreignKey: 'classPackageId',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });
  tables.ClassPackages.hasMany(tables.CreditGrants, { as: 'creditGrants', foreignKey: 'classPackageId' });

  tables.CreditGrants.belongsTo(tables.Purchases, {
    as: 'purchase',
    foreignKey: 'purchaseId',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });
  tables.Purchases.hasOne(tables.CreditGrants, { as: 'creditGrant', foreignKey: 'purchaseId' });

  tables.CreditGrants.belongsTo(tables.Users, {
    as: 'createdBy',
    foreignKey: 'createdByUserId',
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE',
  });
  tables.Users.hasMany(tables.CreditGrants, { as: 'creditGrantsCreated', foreignKey: 'createdByUserId' });

  // Class schedule. onDelete is set on belongsTo first so the inverse association does not replace it.
  tables.ClassSeries.belongsTo(tables.Users, {
    as: 'createdBy',
    foreignKey: 'createdByUserId',
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE',
  });
  tables.Users.hasMany(tables.ClassSeries, { as: 'classSeriesCreated', foreignKey: 'createdByUserId' });

  tables.ClassSeriesSlots.belongsTo(tables.ClassSeries, {
    as: 'classSeries',
    foreignKey: 'classSeriesId',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
  tables.ClassSeries.hasMany(tables.ClassSeriesSlots, { as: 'slots', foreignKey: 'classSeriesId' });

  tables.ClassSeriesTrainingGroups.belongsTo(tables.ClassSeries, {
    as: 'classSeries',
    foreignKey: 'classSeriesId',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
  tables.ClassSeries.hasMany(tables.ClassSeriesTrainingGroups, { as: 'seriesTrainingGroups', foreignKey: 'classSeriesId' });
  tables.ClassSeriesTrainingGroups.belongsTo(tables.TrainingGroups, {
    as: 'trainingGroup',
    foreignKey: 'trainingGroupId',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
  tables.TrainingGroups.hasMany(tables.ClassSeriesTrainingGroups, { as: 'classSeriesLinks', foreignKey: 'trainingGroupId' });

  tables.AthleteProfileTrainingGroups.belongsTo(tables.AthleteProfiles, {
    as: 'athleteProfile',
    foreignKey: 'athleteProfileId',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
  tables.AthleteProfiles.hasMany(tables.AthleteProfileTrainingGroups, {
    as: 'profileTrainingGroups',
    foreignKey: 'athleteProfileId',
  });
  tables.AthleteProfileTrainingGroups.belongsTo(tables.TrainingGroups, {
    as: 'trainingGroup',
    foreignKey: 'trainingGroupId',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
  tables.TrainingGroups.hasMany(tables.AthleteProfileTrainingGroups, {
    as: 'athleteProfileLinks',
    foreignKey: 'trainingGroupId',
  });

  tables.ClassOccurrences.belongsTo(tables.ClassSeries, {
    as: 'classSeries',
    foreignKey: 'classSeriesId',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
  tables.ClassSeries.hasMany(tables.ClassOccurrences, { as: 'occurrences', foreignKey: 'classSeriesId' });

  tables.ClassOccurrenceTrainingGroups.belongsTo(tables.ClassOccurrences, {
    as: 'classOccurrence',
    foreignKey: 'classOccurrenceId',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
  tables.ClassOccurrences.hasMany(tables.ClassOccurrenceTrainingGroups, { as: 'occurrenceTrainingGroups', foreignKey: 'classOccurrenceId' });
  tables.ClassOccurrenceTrainingGroups.belongsTo(tables.TrainingGroups, {
    as: 'trainingGroup',
    foreignKey: 'trainingGroupId',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
  tables.TrainingGroups.hasMany(tables.ClassOccurrenceTrainingGroups, { as: 'classOccurrenceLinks', foreignKey: 'trainingGroupId' });

  tables.ClassSeriesCoaches.belongsTo(tables.ClassSeries, {
    as: 'classSeries',
    foreignKey: 'classSeriesId',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
  tables.ClassSeries.hasMany(tables.ClassSeriesCoaches, { as: 'coaches', foreignKey: 'classSeriesId' });
  tables.ClassSeriesCoaches.belongsTo(tables.AthleteProfiles, {
    as: 'athleteProfile',
    foreignKey: 'athleteProfileId',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
  tables.AthleteProfiles.hasMany(tables.ClassSeriesCoaches, { as: 'classSeriesCoaching', foreignKey: 'athleteProfileId' });

  tables.ClassOccurrenceCoaches.belongsTo(tables.ClassOccurrences, {
    as: 'classOccurrence',
    foreignKey: 'classOccurrenceId',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
  tables.ClassOccurrences.hasMany(tables.ClassOccurrenceCoaches, { as: 'coaches', foreignKey: 'classOccurrenceId' });
  tables.ClassOccurrenceCoaches.belongsTo(tables.AthleteProfiles, {
    as: 'athleteProfile',
    foreignKey: 'athleteProfileId',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
  tables.AthleteProfiles.hasMany(tables.ClassOccurrenceCoaches, { as: 'classOccurrenceCoaching', foreignKey: 'athleteProfileId' });

  tables.ClassReservations.belongsTo(tables.AthleteProfiles, {
    as: 'athleteProfile',
    foreignKey: 'athleteProfileId',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });
  tables.AthleteProfiles.hasMany(tables.ClassReservations, { as: 'classReservations', foreignKey: 'athleteProfileId' });
  tables.ClassReservations.belongsTo(tables.ClassSeries, {
    as: 'classSeries',
    foreignKey: 'classSeriesId',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });
  tables.ClassSeries.hasMany(tables.ClassReservations, { as: 'reservations', foreignKey: 'classSeriesId' });

  tables.ClassConversations.belongsTo(tables.ClassSeries, {
    as: 'classSeries',
    foreignKey: 'classSeriesId',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
  tables.ClassSeries.hasMany(tables.ClassConversations, {
    as: 'classConversations',
    foreignKey: 'classSeriesId',
  });
  tables.ClassConversations.belongsTo(tables.Conversations, {
    as: 'conversation',
    foreignKey: 'conversationId',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });
  tables.Conversations.hasOne(tables.ClassConversations, {
    as: 'classConversation',
    foreignKey: 'conversationId',
  });

  tables.CreditAllocations.belongsTo(tables.ClassReservations, {
    as: 'reservation',
    foreignKey: 'reservationId',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });
  tables.ClassReservations.hasMany(tables.CreditAllocations, { as: 'allocations', foreignKey: 'reservationId' });
  tables.CreditAllocations.belongsTo(tables.CreditGrants, {
    as: 'creditGrant',
    foreignKey: 'creditGrantId',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });
  tables.CreditGrants.hasMany(tables.CreditAllocations, { as: 'allocations', foreignKey: 'creditGrantId' });

  tables.schema = schema;
  return schema.sync({ force: force })
}

module.exports = {
  tables: tables,
  syncTables: syncTables,
}
