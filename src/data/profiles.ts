import type { ProfileStub } from '../types/contest'

/** Phase 1 stubs only. No autofill. Separate postal per person (INSIGHTS). */
export const PROFILE_STUBS: ProfileStub[] = [
  {
    id: 'profile-1',
    display_name: 'Profile 1',
    email: '',
    phone: '',
    address_line: '',
    city: '',
    province: 'ON',
    postal: '',
    notes: 'Stub only. Do not autofill to brand sites until Phase 2 rules reviewed.',
  },
  {
    id: 'profile-2',
    display_name: 'Profile 2',
    email: '',
    phone: '',
    address_line: '',
    city: '',
    province: 'ON',
    postal: '',
    notes: 'Stub only. Separate postal per person. Phone optional until known.',
  },
]
