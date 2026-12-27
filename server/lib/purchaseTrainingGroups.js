'use strict';

const { parseCatalogMembership } = require('./registrationCatalog');

// The one place that decides which training groups a purchase adds to a profile.
// Keys are trainingGroups.key. A key with no catalog row is skipped.

// Package group (purchases.group, the package audience) -> training group keys.
const TRAINING_GROUPS_BY_PACKAGE_GROUP = {
  'fly-kids': ['fly-kids', 'allages'],
};

// Any other catalog package group.
const DEFAULT_PURCHASE_TRAINING_GROUPS = ['allages'];

// Saved on every newly created profile.
const NEW_PROFILE_TRAINING_GROUPS = ['allages'];

// Keys a purchase adds. Only catalog purchases (membership "pkg:<id>") add groups.
function trainingGroupKeysForPurchase(purchase) {
  if (!purchase || parseCatalogMembership(purchase.membership) == null) {
    return [];
  }
  const group = typeof purchase.group === 'string' ? purchase.group.trim() : '';
  const mapped = Object.prototype.hasOwnProperty.call(TRAINING_GROUPS_BY_PACKAGE_GROUP, group)
    ? TRAINING_GROUPS_BY_PACKAGE_GROUP[group]
    : DEFAULT_PURCHASE_TRAINING_GROUPS;
  return mapped;
}

// Keys for a profile: new-profile keys when includeNewProfileGroups, then each purchase's keys. Deduped.
function trainingGroupKeysForProfile(input) {
  const source = input || {};
  const keys = [];
  function add(key) {
    if (keys.indexOf(key) === -1) {
      keys.push(key);
    }
  }
  if (source.includeNewProfileGroups) {
    NEW_PROFILE_TRAINING_GROUPS.forEach(add);
  }
  (source.purchases || []).forEach((purchase) => {
    trainingGroupKeysForPurchase(purchase).forEach(add);
  });
  return keys;
}

module.exports = {
  trainingGroupKeysForPurchase,
  trainingGroupKeysForProfile,
};
