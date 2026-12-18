enum Role {
  SUPER_ADMIN = 'SUPER_ADMIN',
  ADMIN = 'ADMIN',
  ADMIN_VIEWER = 'ADMIN_VIEWER',
  COACH = 'COACH',
  BALLBOY = 'BALLBOY',
  CASHIER = 'CASHIER'
}

export type AdminProfile = {
  mustChangePassword?: boolean;
  branchId: string;
  branch: import('./branch').Branch;
  id: string;
  name: string;
  email: string;
  role: Role;
  phone: string | null;
  joinedAt: Date | null;
  isActive: boolean;
  image: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type UserProfile = {
  isManagement?: boolean;
  managementCourtHourlyPrice?: number;
  managementCoachHourlyPrice?: number;
  managementExtraParticipantHourlyPrice?: number;
  managementPadelHappyHourlyPrice?: number;
  managementPadelPeakHourlyPrice?: number;
  managementTennisHappyHourlyPrice?: number;
  managementTennisPeakHourlyPrice?: number;
  managementValidFrom?: string | null;
  managementValidUntil?: string | null;
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  phone: string;
  phoneVerified: boolean;
  source: 'ONLINE' | 'WALK_IN' | 'ADMIN_CREATED';
  banned: boolean;
  banReason: string | null;
  banExpires: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type Customer = UserProfile;

export type Inventory = {
  id: string;
  name: string;
  description: string;
  image?: string | null;
  sport: 'PADEL' | 'TENNIS';
  quantity: number;
  price: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type InventoryAvailability = {
  id: string;
  name: string;
  description: string;
  image?: string | null;
  sport: 'PADEL' | 'TENNIS';
  price: number;
  totalQuantity: number;
  availableQuantity: number;
  bookedQuantity: number;
};

export type CoachAvailability = {
  additionalHourPrice?: number | null;
  slotId: string;
  coach: {
    id: string;
    name: string;
    email?: string | null;
    phone?: string | null;
    image?: string | null;
    role?: string;
    isInHouseCoach?: boolean;
    coachType?: 'PADEL' | 'PADEL_TENNIS' | 'TENNIS' | null;
  };
  price: number;
  startAt: string;
  endAt: string;
};

export type BallboyAvailability = {
  slotId: string;
  ballboy: {
    id: string;
    name: string;
    email?: string | null;
    phone?: string | null;
    image?: string | null;
    role?: string;
  };
  price: number;
  startAt: string;
  endAt: string;
};

export type Coach = {
  id: string;
  name: string;
  image: string | null;
  coachType: 'PADEL' | 'PADEL_TENNIS' | 'TENNIS' | null;
  coachProfile: string | null;
  achievements: string[];
};

export type PaymentMethod = {
  isOffline?: boolean;
  id: string;
  name: string;
  isActive: boolean;
  fees: number;
  percentage: string;
  channel: string | null;
  logo: string | null;
  sequence: number;
  createdAt: Date;
  updatedAt: Date;
};

export type Banner = {
  id: string;
  isActive: boolean;
  image: string | null;
  link: string | null;
  sequence: number;
  startAt: Date | null;
  endAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type PromoCodeStatus = 'ACTIVE' | 'INACTIVE';

export type PromoCode = {
  id: string;
  name: string;
  code: string;
  discountAmount: number | null;
  discountPercent: number | null;
  startAt: Date;
  endAt: Date;
  status: PromoCodeStatus;
  maxUsage: number;
  usedCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export type Partnership = {
  id: string;
  name: string;
  description: string | null;
  logo: string | null; // absolute URL from GET
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Court = {
  isPublic: boolean;
  bookingWindowMonths?: number | null;
  adminBookingWindowMonths?: number | null;
  rollingPricing?: {
    courtId: string;
    months: number;
    adminMonths?: number;
    days: number[];
    happyHourPrice: number;
    happyHourDiscountPrice: number;
    peakHourPrice: number;
    peakHourDiscountPrice: number;
    closedHours: number[];
  } | null;
  id: string;
  name: string;
  description: string | null;
  sport: 'PADEL' | 'TENNIS';
  isActive: boolean;
  image: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type Staff = {
  branchId: string;
  branch?: import('./branch').Branch;
  id: string;
  name: string;
  email: string;
  role: Role;
  phone: string | null;
  isActive: boolean;
  image: string | null;
  joinedAt: Date | null;
  coachTypeId: string | null;
  coachType?: string | null;
  coachProfile?: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type Membership = {
  isPublic: boolean;
  id: string;
  name: string;
  description: string | null;
  content: string | null;
  contentHtml: string | null;
  sport: 'PADEL' | 'TENNIS';
  type: 'ALL_HOUR' | 'HAPPY_HOUR' | 'AFTER_HOUR';
  price: number;
  sessions: number;
  duration: number; // in days
  sequence: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  features: [];

  benefits?: MembershipBenefit[];
  membershipUser?: MembershipUser[];
};

export type MembershipBenefit = {
  id: string;
  membershipId: string;
  benefit: string;
  createdAt: Date;
  updatedAt: Date;

  membership?: Membership;
};

export type MembershipUser = {
  canCancel?: boolean;
  debtSettledSessions?: number;
  id: string;
  membershipId: string;
  userId: string;
  startDate: Date;
  endDate: Date | null;
  remainingSessions: number;
  remainingDuration: number; // in days
  isExpired: boolean;
  isSuspended: boolean;
  suspensionReason: string | null;
  suspensionEndDate: Date | null;
  createdAt: Date;
  updatedAt: Date;

  user?: UserProfile;
  membership?: Membership;
  invoice?: MembershipInvoice;
};

export type MembershipInvoice = {
  id: string;
  number: string;
  total: number;
  status: PaymentStatus;
  paymentUrl: string | null;
  paymentRequestId: string | null;
  expiresAt: Date | null;
  dueDate?: Date | null;
  paidAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  payment?: {
    id: string;
    amount: number;
    fee: number;
    fees?: number;
    externalRef?: string | null;
    referenceId: string;
    paymentMethodId: string;
    createdAt: Date;
    method: {
      id: string;
      name: string;
      logo: string | null;
      fees?: number;
      percentage?: number;
    };
  };
};

enum Gender {
  MALE,
  FEMALE,
  ALL
}

export type Class = {
  id: string;
  name: string;
  description: string | null;
  content: string | null;
  organizerName: string | null;
  speakerName: string | null;
  image: string | null;
  startDate: Date;
  endDate: Date;
  startTime: string;
  endTime: string;
  price: number;
  sessions: number;
  capacity: number;
  remaining: number;
  maxBookingPax: number;
  gender: Gender;
  ageMin: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type ClassBooking = {
  id: string;
  classId: string;
  userId: string;
  status: BookingStatus;
  totalPrice: number;
  processingFee: number;
  createdAt: Date;
  updatedAt: Date;
  cancelledAt: Date | null;
  cancellationReason: string | null;

  user?: UserProfile;
  class?: Class;
  details?: ClassBookingDetail[];
  invoice?: Invoice;
};

export type ClassBookingDetail = {
  id: string;
  classBookingId: string;
  date: Date;
  time: string;
  price: number;
  attendance: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type Invoice = {
  branch?: import('./branch').Branch;
  id: string;
  bookingId: string;
  classBookingId: string | null;
  membershipUserId: string | null;
  number: string;
  userId: string;
  paymentId: string | null;
  subtotal: number;
  processingFee: number;
  promoDiscountAmount: number;
  total: number;
  status: PaymentStatus;

  issuedAt: Date;
  dueDate: Date | null;
  paidAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;

  user?: UserProfile;
  payment?: Payment;
  booking?: Booking;
  classBooking?: ClassBooking;
  membershipUser?: MembershipUser;
};

enum BookingStatus {
  HOLD = 'HOLD', // temporary hold on slots before payment (expiry)
  CONFIRMED = 'CONFIRMED', // paid; slots locked
  CANCELLED = 'CANCELLED'
}

enum PaymentStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  FAILED = 'FAILED',
  EXPIRED = 'EXPIRED',
  CANCELLED = 'CANCELLED'
}

enum SlotType {
  COURT,
  COACH,
  BALLBOY,
  INVENTORY
}

export type Slot = {
  scheduleClosed?: boolean;
  id: string;
  type: SlotType;
  courtId: string | null;
  staffId: string | null;
  startAt: Date;
  endAt: Date;
  price: number;
  discountPrice?: number | null;
  normalPrice?: number | null;
  isAvailable: boolean;
  availabilityStatus?: 'AVAILABLE' | 'ON_HOLD' | 'BOOKED' | 'UNAVAILABLE';
  createdAt: Date;
  updatedAt: Date;

  court?: Court;
  staff?: Staff;
};

export type Cashier = {
  id: string;
  name: string;
  email: string;
  role: Role;
};

export type Booking = {
  purpose?: 'REGULAR' | 'COACH_TRAINING' | 'EVENT';
  activityName?: string | null;
  serviceForBookingId?: string | null;
  id: string;
  userId: string | null;
  status: BookingStatus;
  totalPrice: number;
  processingFee: number;
  courtNormalPrice?: number;
  courtDiscountPrice?: number;
  membershipUserId?: string | null;
  membershipSessionsUsed?: number;
  createdAt: Date;
  updatedAt: Date;
  holdExpiresAt: Date | null;
  cancelledAt: Date | null;
  cancellationReason: string | null;
  adminNote?: string | null;
  membershipUserId?: string | null;
  membershipSessionsUsed?: number;

  user?: UserProfile | null;
  cashier?: Cashier;
  details?: BookingDetail[];
  inventories?: Inventory[] | BookingInventory[];
  ballboys?: BookingBallboy[];
  coaches?: Staff[] | BookingCoach[];
  bookingCoaches?: BookingCoach[];
  invoice?: Invoice;
};

export type BookingDetail = {
  correctedPrice?: number | null;
  id: string;
  bookingId: string;
  slotId: string;
  courtId: string | null;
  price: number;
  discountPrice?: number | null;
  createdAt: Date;
  updatedAt: Date;

  booking?: Booking;
  slot?: Slot;
  court?: Court;
};

export type BookingInventory = {
  id: string;
  bookingId: string;
  inventoryId: string;
  quantity: number;
  price: number;
  createdAt: Date;
  updatedAt: Date;
  slotId?: string | null;

  booking?: Booking;
  inventory?: Inventory;
  slot?: Slot;
};

export type BookingBallboy = Omit<BookingInventory, 'inventory', 'inventoryId', 'quantity'> & {
  slotId: string;
  courtSlotId?: string | null;
  slot?: Slot;
  courtSlot?: Slot;
};

export type BookingCoachType = {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;

  bookingCoach?: BookingCoach[];
  coachTypeStaffPrices?: CoachTypeStaffPrice[];
};

export type CoachTypeStaffPrice = {
  id: string;
  staffId: string;
  coachTypeId: string;
  basePrice: number;
  createdAt: Date;
  updatedAt: Date;

  staff?: Staff;
  coachType?: BookingCoachType;
};

export type BookingCoach = {
  coachingGroupId?: string | null;
  coachingGroupName?: string | null;
  courtSlotId?: string | null;
  courtSlot?: Slot | null;
  id: string;
  bookingId: string;
  slotId: string;
  bookingCoachTypeId: string;
  price: number;
  status?: BookingStatus;
  cancelledAt?: Date | null;
  cancellationReason?: string | null;
  createdAt: Date;
  updatedAt: Date;

  booking?: Booking;
  slot?: Slot;
  bookingCoachType?: BookingCoachType;
};

export type CourtCostSchedule = {
  id: string;
  courtId: string;
  startAt: string;
  endAt: string;
  price: number;
  happyHourPrice?: number;
  happyHourDiscountPrice?: number | null;
  peakHourPrice?: number;
  peakHourDiscountPrice?: number | null;
  closedHours?: number[];
  isAvailable: boolean;
  createdAt: Date;
  updatedAt: Date;

  court?: Court;
};

export type NotificationAudience = 'USER' | 'ADMIN' | 'ALL';
export type NotificationType =
  | 'ADMIN_PUSH'
  | 'BOOKING_REMINDER'
  | 'PAYMENT_SUCCESS'
  | 'PAYMENT_FAILED'
  | 'SYSTEM';

export type Notification = {
  id: string;
  userId: string | null;
  audience: NotificationAudience;
  type: NotificationType;
  title: string;
  message: string | null;
  data: any | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
  updatedAt: string;
  user?: UserProfile;
};

export type StatItem = {
  value: number;
  formatted?: string;
  percentageChange: number;
  trend: 'up' | 'down';
  description: string;
  subtitle: string;
};

export type DashboardStats = {
  totalRevenue: StatItem;
  totalSales: StatItem;
  newCustomers: StatItem;
  activeAccounts: StatItem;
};

export type DailyTransactionData = {
  date: string;
  total: number;
};

export type DailyTransactionSummary = {
  period: string;
  totalTransactions: number;
  totalRevenue: number;
  averagePerDay: number;
  daysWithTransactions: number;
  dateRange: {
    start: string;
    end: string;
  };
};

export type DailyTransactionsResponse = {
  chartData: DailyTransactionData[];
  summary: DailyTransactionSummary;
};

export type TransactionPeriod = '7days' | '30days' | '3months';

export type OngoingBookingCourt = {
  courtId: string;
  courtName: string;
  courtImage: string;
  slotStart: string;
  slotEnd: string;
  price: number;
};

export type OngoingBookingCoach = {
  coachId?: string;
  coachName: string;
  coachImage?: string;
  slotStart: string;
  slotEnd: string;
  price?: number;
};

export type OngoingBookingBallboy = {
  ballboyId?: string;
  ballboyName: string;
  ballboyImage?: string;
  slotStart: string;
  slotEnd: string;
  price?: number;
};

export type OngoingBookingInventory = {
  inventoryId: string;
  inventoryName: string;
  quantity: number;
  price: number;
};

export type OngoingBookingSchedule = {
  startAt: string;
  endAt: string;
  status: 'upcoming' | 'ongoing' | 'completed';
  minutesFromNow: number;
  timeDisplay: string;
};

export type OngoingBookingInvoice = {
  id: string;
  number: string;
  status: string;
  total: number;
  paidAt: string | null;
};

export type OngoingBookingItem = {
  booking: {
    purpose?: 'REGULAR' | 'COACH_TRAINING' | 'EVENT';
    activityName?: string | null;
    id: string;
    userId: string | null;
    status: string;
    totalPrice: number;
    processingFee: number;
    createdAt: string;
  };
  user: {
    id: string;
    name: string;
    email: string | null;
    phone: string;
    image: string | null;
  } | null;
  schedule: OngoingBookingSchedule;
  courts: OngoingBookingCourt[];
  coaches: OngoingBookingCoach[];
  ballboys: OngoingBookingBallboy[];
  inventories: OngoingBookingInventory[];
  invoice: OngoingBookingInvoice | null;
};

export type AdminNotification = {
  id: string;
  userId: string | null;
  audience: NotificationAudience;
  type: NotificationType;
  title: string;
  message: string | null;
  data: any | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    name: string;
    email: string | null;
    phone: string;
  };
};

export type CreateNotificationPayload = {
  userId?: string;
  audience?: NotificationAudience;
  title: string;
  message?: string;
  type?: NotificationType;
  data?: Record<string, any>;
};

// Credit Card Types
export type CreditCard = {
  id: string;
  cardBrand: 'VISA' | 'MASTERCARD' | 'AMEX' | 'DISCOVER';
  last4: string;
  expMonth: number;
  expYear: number;
  isDefault: boolean;
  createdAt: Date;
  updatedAt?: Date;
};

export type CardPaymentNewCard = {
  saveCard?: boolean;
  tokenId?: string;
};

export type CardPaymentSavedCard = {
  savedCardId: string;
  cvv: string;
};

export type CardPayment = CardPaymentNewCard | CardPaymentSavedCard;

export type ThreeDSChallenge = {
  type: 'REDIRECT_CUSTOMER';
  value: string;
  descriptor: 'WEB_URL';
};

export type CheckoutResponse = {
  bookingId?: string;
  invoiceId?: string;
  invoiceNumber?: string;
  membershipUserId?: string;
  totalPrice?: number;
  processingFee?: number;
  total?: number;
  subtotal?: number;
  status?: string;
  paymentStatus: 'PENDING' | 'PAID' | 'REQUIRES_ACTION' | 'SUCCEEDED' | 'FAILED';
  paymentActions?: ThreeDSChallenge[];
  paymentUrl?: string;
  snapToken?: string;
  snapRedirectUrl?: string;
};

export type SaveCreditCardResponse = {
  success: boolean;
  message: string;
  data: CreditCard | null;
};

export type ListCreditCardsResponse = {
  success: boolean;
  message: string;
  data: {
    cards: CreditCard[];
    total: number;
  };
};

export type CardCheckoutPayload = {
  paymentMethodId: string;
  courtSlots?: string[];
  coachSlots?: string[];
  ballboySlots?: string[];
  inventories?: Array<{
    inventoryId: string;
    quantity: number;
  }>;
  cardPayment: CardPayment;
};

export type MembershipCardCheckoutPayload = {
  membershipId: string;
  paymentMethodId: string;
  cardPayment: CardPayment;
};
export type TopCourt = {
  court: { id: string; name: string };
  bookings: number;
};

export type CourtBookedHours = {
  court: { id: string; name: string; sport: string };
  bookedHours: number;
  bookingCount: number;
};

export type TopHour = {
  hour: string;
  count: number;
};

export type TopDay = {
  day: string;
  count: number;
};

export type TopCoach = {
  coach: { id: string; name: string };
  sessions: number;
};

export type BusinessInsightsResponse = {
  courts: {
    total: number;
    booked: number;
    utilization: string;
    totalBookedHours: number;
    topCourts: TopCourt[];
    courtHours: CourtBookedHours[];
    topHours: TopHour[];
    topDays: TopDay[];
  };
  coaches: {
    total: number;
    active: number;
    totalSessions: number;
    topCoaches: TopCoach[];
  };
  inventory: {
    totalItems: number;
    itemsUsed: number;
    totalValue: number;
    utilizationRate: string;
  };
  memberships: {
    total: number;
    active: number;
    newInPeriod: number;
    activePercentage: string;
  };
  bookings: {
    total: number;
    confirmed: number;
    confirmationRate: string;
  };
  revenue: {
    total: number;
    transactions: number;
    avgPerTransaction: string;
  };
  dateRange: {
    startDate: string;
    endDate: string;
  };
};
