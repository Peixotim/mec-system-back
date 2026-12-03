export const orderStatuses = ['open', 'awaitingApproval', 'inProgress', 'finished'] as const;

export type OrderStatus = (typeof orderStatuses)[number];
