// app/customer/address/addAddress.tsx — Figma_Customer/Profile/Saved Address-1.png
import React from "react";
import { router } from "expo-router";
import CustomerAddressForm from "@components/customer/CustomerAddressForm";

export default function AddAddressScreen() {
  return <CustomerAddressForm mode="create" onDone={() => router.back()} />;
}
