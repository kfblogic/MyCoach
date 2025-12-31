import { supabase } from "@lib/supabase";

type CustomerPayload = {
  id: string;
  name: string;
  phone: string;
  email?: string;
};

type CreateOnlinePaymentArgs = {
  bookingId: string;
  amount?: number;
  subtotal?: number;
  tax?: number;
  serviceFee?: number;
  total?: number;
  customer?: CustomerPayload;
};

export async function createOnlinePayment(args: CreateOnlinePaymentArgs) {
  const body: any = { booking_id: args.bookingId };

  if (
    typeof args.amount === "number" &&
    typeof args.subtotal === "number" &&
    typeof args.tax === "number" &&
    typeof args.serviceFee === "number" &&
    typeof args.total === "number" &&
    args.customer
  ) {
    body.amount = args.amount;
    body.subtotal = args.subtotal;
    body.tax = args.tax;
    body.service_fee = args.serviceFee;
    body.total = args.total;
    body.customer = args.customer;
  }

  const { data, error } = await supabase.functions.invoke(
    "create-pakasir-payment",
    { body }
  );

  if (error) throw error;
  if (!data?.redirect_url) {
    throw new Error("redirect_url tidak tersedia dari payment gateway.");
  }

  return { redirectUrl: String(data.redirect_url) };
}
