import type { NetizenCodeApi } from "../shared/ipc-contract";

declare global {
  interface Window {
    netizenCode: NetizenCodeApi;
  }
}

export {};
