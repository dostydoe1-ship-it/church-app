export interface Member {
  id: string;
  user_id: string | null;
  name: string;
  email: string | null;
  record_only?: boolean;
  phone: string | null;
  address: string | null;
  date_of_birth: string | null;
  gender: 'Male' | 'Female' | null;
  branch_id: string;
  role: 'Super Admin' | 'Admin Assistant' | 'Branch Admin' | 'Treasurer' | 'Secretary' | 'Member';
  status: 'pending' | 'approved' | 'rejected';
  approved_by: string | null;
  approved_at: string | null;
  profile_photo_url: string | null;
  profile_picture: string | null;
  joined_date: string;
  created_at: string;
}

export interface Branch {
  id: string;
  name: string;
  location: string;
  created_at: string;
  updated_at: string;
}

export interface Attendance {
  id: string;
  member_id: string;
  branch_id: string;
  date: string;
  service_type: 'Sabbath' | 'Midweek' | 'Special';
  status: 'present' | 'absent' | 'excused';
  notes: string | null;
  recorded_by: string;
  check_in_time: string;
  check_out_time: string | null;
  created_at: string;
}

export interface Contribution {
  id: string;
  member_id: string;
  branch_id: string;
  type: 'tithe' | 'offering' | 'donation' | 'passover_cloth' | 'passover_show' | 'atonement_cloth' | 'atonement_show' | 'purim' | 'yearly_goal' | 'funeral' | 'wedding' | 'building' | 'other';
  amount: number;
  date: string;
  payment_method: 'Cash' | 'Bank Transfer' | 'Card' | 'PayPal' | 'Other';
  reference_number: string | null;
  notes: string | null;
  recorded_by: string;
  verified_by: string | null;
  verified_at: string | null;
  created_at: string;
}

export interface Event {
  id: string;
  title: string;
  description: string | null;
  event_type: 'Passover' | 'Pentecost' | 'Atonement' | 'Purim' | 'Sabbath' | 'Conference' | 'Other';
  start_date: string;
  end_date: string | null;
  branch_id: string | null;
  location: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface Sermon {
  id: string;
  title: string;
  description: string | null;
  speaker: string;
  date: string;
  branch_id: string | null;
  video_url: string | null;
  audio_url: string | null;
  thumbnail_url: string | null;
  duration: number | null;
  scripture_reference: string | null;
  tags: string[];
  uploaded_by: string;
  created_at: string;
  updated_at: string;
}

export interface Notification {
  id: string;
  member_id: string;
  title: string;
  message: string;
  type: 'info' | 'announcement' | 'reminder' | 'alert';
  is_read: boolean;
  created_at: string;
}

export interface Pledge {
  id: string;
  member_id: string;
  contribution_type: 'tithe' | 'offering' | 'donation' | 'passover_cloth' | 'passover_show' | 'atonement_cloth' | 'atonement_show' | 'purim' | 'yearly_goal' | 'funeral' | 'wedding' | 'building' | 'other';
  total_amount: number;
  paid_amount: number;
  remaining_amount: number;
  start_date: string;
  end_date: string | null;
  status: 'active' | 'completed' | 'cancelled';
  created_at: string;
  updated_at: string;
}
