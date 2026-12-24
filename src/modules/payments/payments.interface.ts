import { ObjectId } from "mongodb";
import { db } from "../../config/db.ts";

export type PaymentGateway = "sslcommerz" | "cod";

export type PaymentStatus =
  | "UNPAID"
  | "PENDING"
  | "INITIATED"
  | "PAID"
  | "FAILED"
  | "CANCELLED"
  | "EXPIRED"
  | "REFUNDED";

export interface Payment {
  _id?: ObjectId | string;

  orderId: ObjectId | string;
  customerId: ObjectId | string;
  storeId: ObjectId | string;

  gateway: PaymentGateway;

  transactionId: string;
  gatewayTransactionId?: string;
  sessionKey?: string;

  amount: number;
  currency: "BDT";

  status: PaymentStatus;

  gatewayResponse?: {
    valId?: string;
    bankTransactionId?: string;
    cardType?: string;
    cardBrand?: string;
  };

  validation?: {
    isValidated: boolean;
    validatedAt?: Date;
  };

  failureReason?: string;

  createdAt: Date;
  updatedAt: Date;
  paidAt?: Date;
}

export const paymentCollection = db.collection<Payment>("payments");
