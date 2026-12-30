export type LoyaltyCampaignStatus =
  | 'draft'
  | 'published'
  | 'paused'
  | 'archived'
  | 'expired';

export type LoyaltyProgramType = 'digital_stamp_card';

export type CardBackgroundStyle = 'solid' | 'gradient' | 'pattern';
export type CardCornerRadius = 'sm' | 'md' | 'lg' | 'xl';
export type CardLogoPlacement = 'left' | 'center' | 'right';
export type StampAreaAppearance = 'surface' | 'transparent' | 'bordered' | 'tinted';

export type StampIconKey =
  | 'check'
  | 'star'
  | 'heart'
  | 'coffee'
  | 'shopping_bag'
  | 'gift'
  | 'crown'
  | 'leaf'
  | 'bread'
  | 'utensils'
  | 'sparkles'
  | 'business_logo';

export type StampShape = 'circle' | 'rounded_square' | 'square' | 'hexagon';
export type StampSize = 'sm' | 'md' | 'lg';
export type StampSpacing = 'compact' | 'normal' | 'relaxed';
export type StampGridLayout = 'auto' | '4' | '5' | '6';

export type RewardType =
  | 'free_product'
  | 'free_service'
  | 'fixed_discount'
  | 'percentage_discount'
  | 'custom_reward';

export type BranchAssignmentMode = 'all_active' | 'selected' | 'single';

export type LoyaltyPermissionKey =
  | 'loyalty.view'
  | 'loyalty.create'
  | 'loyalty.edit'
  | 'loyalty.publish'
  | 'loyalty.pause'
  | 'loyalty.archive'
  | 'loyalty.duplicate'
  | 'loyalty.assign_branches';

export interface LoyaltyCardDesign {
  theme_id: string;
  use_business_logo: boolean;
  campaign_logo_url: string | null;
  card_title: string;
  card_subtitle: string;
  background_color: string;
  secondary_color: string;
  text_color: string;
  accent_color: string;
  border_color: string;
  background_style: CardBackgroundStyle;
  corner_radius: CardCornerRadius;
  logo_placement: CardLogoPlacement;
  reward_label: string;
  stamp_area_appearance: StampAreaAppearance;
}

export interface StampConfiguration {
  stamp_count: number;
  icon: StampIconKey;
  shape: StampShape;
  empty_color: string;
  collected_color: string;
  border_color: string;
  icon_color: string;
  size: StampSize;
  spacing: StampSpacing;
  grid_layout: StampGridLayout;
  show_numbers: boolean;
}

export interface RewardConfiguration {
  reward_name: string;
  reward_description: string;
  required_stamps: number;
  reward_type: RewardType;
  terms_and_conditions: string;
  validity_days: number;
  minimum_purchase_php: number;
  eligible_items: string;
  excluded_items: string;
  discount_amount_php: number | null;
  discount_percentage: number | null;
  max_discount_amount_php: number | null;
  product_or_service_details: string;
  allow_repeat_cycles?: boolean;
}

export interface CampaignBranchAssignment {
  id: string;
  campaign_id: string;
  business_id: string;
  branch_id: string;
  created_at: string;
}

export interface CampaignVersion {
  id: string;
  campaign_id: string;
  business_id: string;
  version_number: number;
  configuration_snapshot: {
    name: string;
    description: string;
    design_config: LoyaltyCardDesign;
    stamp_config: StampConfiguration;
    reward_config: RewardConfiguration;
    required_stamps: number;
    starts_at: string | null;
    ends_at: string | null;
    branch_ids: string[];
  };
  created_by: string;
  created_at: string;
}

export type CampaignEventType =
  | 'campaign_created'
  | 'draft_updated'
  | 'campaign_published'
  | 'campaign_paused'
  | 'campaign_resumed'
  | 'campaign_archived'
  | 'campaign_duplicated'
  | 'branches_updated'
  | 'campaign_updated';

export interface CampaignEvent {
  id: string;
  campaign_id: string;
  business_id: string;
  actor_id: string;
  actor_name: string;
  event_type: CampaignEventType;
  previous_status: LoyaltyCampaignStatus | null;
  new_status: LoyaltyCampaignStatus | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface LoyaltyCampaign {
  id: string;
  business_id: string;
  name: string;
  description: string;
  internal_ref: string | null;
  program_type: LoyaltyProgramType;
  status: LoyaltyCampaignStatus;
  design_config: LoyaltyCardDesign;
  stamp_config: StampConfiguration;
  reward_config: RewardConfiguration;
  required_stamps: number;
  branch_assignment_mode: BranchAssignmentMode;
  no_expiration: boolean;
  starts_at: string | null;
  ends_at: string | null;
  created_by: string;
  updated_by: string;
  published_at: string | null;
  paused_at: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface LoyaltyCampaignWithBranches extends LoyaltyCampaign {
  branch_ids: string[];
  effective_status: LoyaltyCampaignStatus;
}

export interface LoyaltyCampaignInput {
  id?: string;
  name: string;
  description: string;
  internal_ref: string | null;
  program_type: LoyaltyProgramType;
  design_config: LoyaltyCardDesign;
  stamp_config: StampConfiguration;
  reward_config: RewardConfiguration;
  branch_assignment_mode: BranchAssignmentMode;
  branch_ids: string[];
  no_expiration: boolean;
  starts_at: string | null;
  ends_at: string | null;
}
