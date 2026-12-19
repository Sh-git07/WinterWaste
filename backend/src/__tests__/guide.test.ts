import { describe, expect, it } from 'vitest';
import { computeJourneyStep } from '../../../frontend/src/guide/journeys';
import { FAQ_EN } from '../../../frontend/src/guide/faq.en';
import { FAQ_HI } from '../../../frontend/src/guide/faq.hi';
import { searchFaq } from '../../../frontend/src/guide/faqSearch';

describe('Winter Guide journey steps', () => {
  it('computes visitor steps with and without inviteRequired', () => {
    expect(computeJourneyStep('visitor', {}).stepId).toBe('what_is');
    expect(computeJourneyStep('visitor', { inviteRequired: true }).stepId).toBe('invite_code');
  });

  it('computes all donor journey steps', () => {
    expect(computeJourneyStep('donor', { hasArea: false }).stepId).toBe('complete_area');
    expect(computeJourneyStep('donor', { hasArea: true, donations: [] }).stepId).toBe('create_donation');
    expect(
      computeJourneyStep('donor', {
        hasArea: true,
        donations: [{ donationId: '1', status: 'AVAILABLE' }],
      }).stepId
    ).toBe('waiting_claim');
    expect(
      computeJourneyStep('donor', {
        hasArea: true,
        donations: [{ donationId: '1', status: 'ASSIGNED', hasPickupCode: false }],
      }).stepId
    ).toBe('volunteer_assigned');
    expect(
      computeJourneyStep('donor', {
        hasArea: true,
        donations: [{ donationId: '1', status: 'ASSIGNED', hasPickupCode: true }],
      }).stepId
    ).toBe('show_pickup_code');
    expect(
      computeJourneyStep('donor', {
        hasArea: true,
        donations: [{ donationId: '1', status: 'COLLECTED' }],
      }).stepId
    ).toBe('handed_over');
    expect(
      computeJourneyStep('donor', {
        hasArea: true,
        donations: [{ donationId: '1', status: 'COMPLETED' }],
      }).stepId
    ).toBe('done');
  });

  it('computes all NGO journey steps', () => {
    expect(computeJourneyStep('ngo', { hasNgoProfileSetup: false }).stepId).toBe('set_profile');
    expect(computeJourneyStep('ngo', { hasNgoProfileSetup: true, claims: [] }).stepId).toBe('browse_marketplace');
    expect(
      computeJourneyStep('ngo', {
        hasNgoProfileSetup: true,
        claims: [{ donationId: '1', status: 'CLAIMED' }],
      }).stepId
    ).toBe('waiting_volunteer');
    expect(
      computeJourneyStep('ngo', {
        hasNgoProfileSetup: true,
        claims: [{ donationId: '1', status: 'DELIVERED' }],
      }).stepId
    ).toBe('confirm_receipt');
    expect(
      computeJourneyStep('ngo', {
        hasNgoProfileSetup: true,
        claims: [{ donationId: '1', status: 'COMPLETED' }],
      }).stepId
    ).toBe('claim');
  });

  it('computes all volunteer journey steps', () => {
    expect(computeJourneyStep('volunteer', { openTasksCount: 0, tasks: [] }).stepId).toBe('browse_tasks');
    expect(computeJourneyStep('volunteer', { openTasksCount: 2, tasks: [] }).stepId).toBe('accept');
    expect(
      computeJourneyStep('volunteer', { tasks: [{ donationId: '1', status: 'ASSIGNED' }] }).stepId
    ).toBe('enter_code');
    expect(
      computeJourneyStep('volunteer', { tasks: [{ donationId: '1', status: 'COLLECTED' }] }).stepId
    ).toBe('deliver');
    expect(
      computeJourneyStep('volunteer', { tasks: [{ donationId: '1', status: 'DELIVERED' }] }).stepId
    ).toBe('delivered');
  });
});

describe('Winter Guide FAQ search (EN & HI)', () => {
  it('ships at least 25 entries in both English and Hindi', () => {
    expect(FAQ_EN.length).toBeGreaterThanOrEqual(25);
    expect(FAQ_HI.length).toBeGreaterThanOrEqual(25);
  });

  it('matches known English and Hindi queries', () => {
    const enMatch = searchFaq('What is the 4-digit pickup code?', 'en');
    expect(enMatch.matched?.id).toBe('pickup-code-what');

    const hiMatch = searchFaq('पिकअप कोड कौन देख सकता है', 'hi');
    expect(hiMatch.matched?.id).toBe('pickup-code-who');
  });

  it('returns null match with 3 closest suggestions below confidence threshold', () => {
    const unknown = searchFaq('zzzzzxxyyqqqq', 'en');
    expect(unknown.matched).toBeNull();
    expect(unknown.topSuggestions).toHaveLength(3);
  });
});
