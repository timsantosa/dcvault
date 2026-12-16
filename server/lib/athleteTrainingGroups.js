'use strict';

const { trainingGroupKeysForProfile } = require('./purchaseTrainingGroups');
const { parseId } = require('./ids');

// profileId -> [{ id, key, label }], each list sorted by id.
async function trainingGroupsByProfileId(db, profileIds) {
  const grouped = {};
  const ids = [];
  (profileIds || []).forEach((profileId) => {
    const id = Number(profileId);
    if (!grouped[id]) {
      grouped[id] = [];
      ids.push(id);
    }
  });
  if (!ids.length) {
    return grouped;
  }
  const rows = await db.tables.AthleteProfileTrainingGroups.findAll({
    where: { athleteProfileId: ids },
    include: [{
      model: db.tables.TrainingGroups,
      as: 'trainingGroup',
      attributes: ['id', 'key', 'label'],
    }],
  });
  rows.forEach((row) => {
    const group = row.trainingGroup;
    if (!group || !grouped[row.athleteProfileId]) {
      return;
    }
    grouped[row.athleteProfileId].push({
      id: Number(group.id),
      key: group.key,
      label: group.label,
    });
  });
  ids.forEach((id) => {
    grouped[id].sort((a, b) => a.id - b.id);
  });
  return grouped;
}

// Profile row -> { athlete: { firstName, dob, trainingGroups }, trainingGroups }
// for eligibilityReason. trainingGroups is the whole catalog.
async function loadEligibilityInput(db, profile) {
  const groups = await trainingGroupsByProfileId(db, [profile.id]);
  const rows = await db.tables.TrainingGroups.findAll({
    attributes: ['id', 'key', 'label'],
    order: [['id', 'ASC']],
  });
  return {
    athlete: {
      firstName: profile.firstName,
      dob: profile.dob,
      trainingGroups: groups[Number(profile.id)] || [],
    },
    trainingGroups: rows.map((row) => ({ id: Number(row.id), key: row.key, label: row.label })),
  };
}

// Adds missing groups. Does not remove any. Which groups is decided in purchaseTrainingGroups.js.
// includeNewProfileGroups saves the new-profile groups on create.
// purchases, when passed, are that checkout. Otherwise catalog purchases are loaded for
// athleteId; a null athleteId adds no purchase groups.
async function addTrainingGroupsForProfile(db, athleteProfileId, athleteId, options) {
  const opts = options || {};
  const transaction = opts.transaction;
  const purchases = opts.purchases || (athleteId == null ? [] : await db.tables.Purchases.findAll({
    where: { athleteId: athleteId },
    attributes: ['membership', 'group'],
    transaction: transaction,
  }));
  const keys = trainingGroupKeysForProfile({
    includeNewProfileGroups: opts.includeNewProfileGroups,
    purchases: purchases,
  });
  if (keys.length === 0) {
    return;
  }
  const groups = await db.tables.TrainingGroups.findAll({
    where: { key: keys },
    attributes: ['id'],
    transaction: transaction,
  });
  if (groups.length === 0) {
    return;
  }
  // INSERT IGNORE: the unique (athleteProfileId, trainingGroupId) index skips groups already on the profile.
  await db.tables.AthleteProfileTrainingGroups.bulkCreate(groups.map((row) => ({
    athleteProfileId: athleteProfileId,
    trainingGroupId: row.id,
  })), { ignoreDuplicates: true, transaction: transaction });
}

// Adds the groups that come with linking athleteId to a profile: the new-profile groups when
// isNew, plus the athlete's purchase groups if the profile's user may have them.
async function addGroupsForLinkedAthlete(db, input) {
  const transaction = input.transaction;
  let purchaseAthleteId = input.athleteId == null ? null : input.athleteId;
  if (purchaseAthleteId != null && !input.canEditOthers) {
    const athlete = await db.tables.Athletes.findByPk(purchaseAthleteId, {
      attributes: ['userId'],
      transaction: transaction,
    });
    if (!mayCopyPurchaseGroups(athlete && athlete.userId, input.profileUserId)) {
      purchaseAthleteId = null;
    }
  }
  await addTrainingGroupsForProfile(db, input.profileId, purchaseAthleteId, {
    includeNewProfileGroups: input.isNew,
    transaction: transaction,
  });
}

// Checkout adds the purchase's groups only when a profile is already linked.
// purchase is the saved purchases row (membership and group).
// Never throws: it runs after payment and the credit grant are saved, so a failure here
// must not fail the checkout. A missed group can be added by staff.
async function addCheckoutTrainingGroup(db, athleteId, purchase) {
  if (!purchase) {
    return;
  }
  try {
    const profile = await db.tables.AthleteProfiles.findOne({
      where: { athleteId: athleteId },
      attributes: ['id'],
    });
    if (!profile) {
      return;
    }
    await addTrainingGroupsForProfile(db, profile.id, athleteId, {
      purchases: [{ membership: purchase.membership, group: purchase.group }],
    });
  } catch (error) {
    console.error(`Failed to add checkout training groups for athlete ${athleteId}, purchase ${purchase.id}:`, error);
  }
}

// Whether a profile save should add the new-profile and purchase groups.
// Not when the request set the groups explicitly: that list is kept as sent.
// Otherwise on create, or when the linked athlete changes.
function shouldAddDerivedGroups(input) {
  const source = input || {};
  if (source.groupsWritten) {
    return false;
  }
  return Boolean(source.isCreate || source.athleteLinkChanged);
}

// A member only receives purchase groups from an athlete on their own account.
// (Staff who can edit other profiles skip this check.)
function mayCopyPurchaseGroups(athleteUserId, profileUserId) {
  const athleteUser = parseId(athleteUserId);
  return athleteUser != null && athleteUser === parseId(profileUserId);
}

module.exports = {
  trainingGroupsByProfileId,
  loadEligibilityInput,
  addGroupsForLinkedAthlete,
  addCheckoutTrainingGroup,
  mayCopyPurchaseGroups,
  shouldAddDerivedGroups,
};
