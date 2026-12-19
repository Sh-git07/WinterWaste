export type GuideRole = 'visitor' | 'donor' | 'ngo' | 'volunteer' | 'admin';

export interface GuideDonationSummary {
  donationId: string;
  status: string;
  effectiveStatus?: string;
  hasPickupCode?: boolean;
}

export interface JourneyInputData {
  hasArea?: boolean;
  inviteRequired?: boolean;
  hasNgoProfileSetup?: boolean;
  donations?: GuideDonationSummary[];
  claims?: GuideDonationSummary[];
  openTasksCount?: number;
  tasks?: GuideDonationSummary[];
}

export interface JourneyStepResult {
  role: GuideRole;
  stepId: string;
  stepIndex: number;
  totalSteps: number;
  titleKey: string;
  descKey: string;
  actionLabelKey: string;
  actionPath: string;
}

export function computeJourneyStep(role: GuideRole, data: JourneyInputData = {}): JourneyStepResult {
  if (role === 'visitor') {
    if (data.inviteRequired) {
      return {
        role,
        stepId: 'invite_code',
        stepIndex: 4,
        totalSteps: 4,
        titleKey: 'guide.journey.visitor.invite_code.title',
        descKey: 'guide.journey.visitor.invite_code.desc',
        actionLabelKey: 'guide.journey.visitor.invite_code.action',
        actionPath: '/register',
      };
    }
    return {
      role,
      stepId: 'what_is',
      stepIndex: 1,
      totalSteps: 4,
      titleKey: 'guide.journey.visitor.what_is.title',
      descKey: 'guide.journey.visitor.what_is.desc',
      actionLabelKey: 'guide.journey.visitor.what_is.action',
      actionPath: '/register',
    };
  }

  if (role === 'admin') {
    return {
      role,
      stepId: 'impact_overview',
      stepIndex: 1,
      totalSteps: 1,
      titleKey: 'guide.journey.admin.overview.title',
      descKey: 'guide.journey.admin.overview.desc',
      actionLabelKey: 'guide.journey.admin.overview.action',
      actionPath: '/impact',
    };
  }

  if (role === 'donor') {
    const list = data.donations ?? [];
    if (data.hasArea === false) {
      return {
        role,
        stepId: 'complete_area',
        stepIndex: 1,
        totalSteps: 7,
        titleKey: 'guide.journey.donor.complete_area.title',
        descKey: 'guide.journey.donor.complete_area.desc',
        actionLabelKey: 'guide.journey.donor.complete_area.action',
        actionPath: '/donor',
      };
    }
    const statuses = list.map((d) => d.effectiveStatus ?? d.status);
    if (list.length === 0) {
      return {
        role,
        stepId: 'create_donation',
        stepIndex: 2,
        totalSteps: 7,
        titleKey: 'guide.journey.donor.create_donation.title',
        descKey: 'guide.journey.donor.create_donation.desc',
        actionLabelKey: 'guide.journey.donor.create_donation.action',
        actionPath: '/donor',
      };
    }
    if (statuses.includes('ASSIGNED')) {
      const assigned = list.find((d) => (d.effectiveStatus ?? d.status) === 'ASSIGNED');
      if (assigned?.hasPickupCode) {
        return {
          role,
          stepId: 'show_pickup_code',
          stepIndex: 5,
          totalSteps: 7,
          titleKey: 'guide.journey.donor.show_pickup_code.title',
          descKey: 'guide.journey.donor.show_pickup_code.desc',
          actionLabelKey: 'guide.journey.donor.show_pickup_code.action',
          actionPath: '/donor',
        };
      }
      return {
        role,
        stepId: 'volunteer_assigned',
        stepIndex: 4,
        totalSteps: 7,
        titleKey: 'guide.journey.donor.volunteer_assigned.title',
        descKey: 'guide.journey.donor.volunteer_assigned.desc',
        actionLabelKey: 'guide.journey.donor.volunteer_assigned.action',
        actionPath: '/donor',
      };
    }
    if (statuses.includes('COLLECTED') || statuses.includes('DELIVERED')) {
      return {
        role,
        stepId: 'handed_over',
        stepIndex: 6,
        totalSteps: 7,
        titleKey: 'guide.journey.donor.handed_over.title',
        descKey: 'guide.journey.donor.handed_over.desc',
        actionLabelKey: 'guide.journey.donor.handed_over.action',
        actionPath: '/donor',
      };
    }
    if (statuses.includes('AVAILABLE') || statuses.includes('CLAIMED')) {
      return {
        role,
        stepId: 'waiting_claim',
        stepIndex: 3,
        totalSteps: 7,
        titleKey: 'guide.journey.donor.waiting_claim.title',
        descKey: 'guide.journey.donor.waiting_claim.desc',
        actionLabelKey: 'guide.journey.donor.waiting_claim.action',
        actionPath: '/donor',
      };
    }
    return {
      role,
      stepId: 'done',
      stepIndex: 7,
      totalSteps: 7,
      titleKey: 'guide.journey.donor.done.title',
      descKey: 'guide.journey.donor.done.desc',
      actionLabelKey: 'guide.journey.donor.done.action',
      actionPath: '/impact',
    };
  }

  if (role === 'ngo') {
    const claims = data.claims ?? [];
    if (data.hasNgoProfileSetup === false) {
      return {
        role,
        stepId: 'set_profile',
        stepIndex: 1,
        totalSteps: 5,
        titleKey: 'guide.journey.ngo.set_profile.title',
        descKey: 'guide.journey.ngo.set_profile.desc',
        actionLabelKey: 'guide.journey.ngo.set_profile.action',
        actionPath: '/ngo',
      };
    }
    const statuses = claims.map((c) => c.effectiveStatus ?? c.status);
    if (statuses.includes('DELIVERED')) {
      return {
        role,
        stepId: 'confirm_receipt',
        stepIndex: 5,
        totalSteps: 5,
        titleKey: 'guide.journey.ngo.confirm_receipt.title',
        descKey: 'guide.journey.ngo.confirm_receipt.desc',
        actionLabelKey: 'guide.journey.ngo.confirm_receipt.action',
        actionPath: '/ngo',
      };
    }
    if (
      statuses.includes('CLAIMED') ||
      statuses.includes('ASSIGNED') ||
      statuses.includes('COLLECTED')
    ) {
      return {
        role,
        stepId: 'waiting_volunteer',
        stepIndex: 4,
        totalSteps: 5,
        titleKey: 'guide.journey.ngo.waiting_volunteer.title',
        descKey: 'guide.journey.ngo.waiting_volunteer.desc',
        actionLabelKey: 'guide.journey.ngo.waiting_volunteer.action',
        actionPath: '/ngo',
      };
    }
    if (claims.length === 0) {
      return {
        role,
        stepId: 'browse_marketplace',
        stepIndex: 2,
        totalSteps: 5,
        titleKey: 'guide.journey.ngo.browse_marketplace.title',
        descKey: 'guide.journey.ngo.browse_marketplace.desc',
        actionLabelKey: 'guide.journey.ngo.browse_marketplace.action',
        actionPath: '/ngo',
      };
    }
    return {
      role,
      stepId: 'claim',
      stepIndex: 3,
      totalSteps: 5,
      titleKey: 'guide.journey.ngo.claim.title',
      descKey: 'guide.journey.ngo.claim.desc',
      actionLabelKey: 'guide.journey.ngo.claim.action',
      actionPath: '/ngo',
    };
  }

  // volunteer
  const tasks = data.tasks ?? [];
  const taskStatuses = tasks.map((t) => t.effectiveStatus ?? t.status);
  if (taskStatuses.includes('COLLECTED')) {
    return {
      role,
      stepId: 'deliver',
      stepIndex: 6,
      totalSteps: 7,
      titleKey: 'guide.journey.volunteer.deliver.title',
      descKey: 'guide.journey.volunteer.deliver.desc',
      actionLabelKey: 'guide.journey.volunteer.deliver.action',
      actionPath: '/volunteer',
    };
  }
  if (taskStatuses.includes('ASSIGNED')) {
    return {
      role,
      stepId: 'enter_code',
      stepIndex: 4,
      totalSteps: 7,
      titleKey: 'guide.journey.volunteer.enter_code.title',
      descKey: 'guide.journey.volunteer.enter_code.desc',
      actionLabelKey: 'guide.journey.volunteer.enter_code.action',
      actionPath: '/volunteer',
    };
  }
  if (taskStatuses.includes('DELIVERED')) {
    return {
      role,
      stepId: 'delivered',
      stepIndex: 7,
      totalSteps: 7,
      titleKey: 'guide.journey.volunteer.delivered.title',
      descKey: 'guide.journey.volunteer.delivered.desc',
      actionLabelKey: 'guide.journey.volunteer.delivered.action',
      actionPath: '/volunteer',
    };
  }
  if ((data.openTasksCount ?? 0) > 0) {
    return {
      role,
      stepId: 'accept',
      stepIndex: 2,
      totalSteps: 7,
      titleKey: 'guide.journey.volunteer.accept.title',
      descKey: 'guide.journey.volunteer.accept.desc',
      actionLabelKey: 'guide.journey.volunteer.accept.action',
      actionPath: '/volunteer',
    };
  }
  return {
    role,
    stepId: 'browse_tasks',
    stepIndex: 1,
    totalSteps: 7,
    titleKey: 'guide.journey.volunteer.browse_tasks.title',
    descKey: 'guide.journey.volunteer.browse_tasks.desc',
    actionLabelKey: 'guide.journey.volunteer.browse_tasks.action',
    actionPath: '/volunteer',
  };
}
