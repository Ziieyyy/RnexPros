-- Add review_comment field to variation_orders table
-- This allows Clients to add comments when accepting or declining variation orders

ALTER TABLE variation_orders 
ADD COLUMN IF NOT EXISTS review_comment TEXT;

-- Add comment to document the field
COMMENT ON COLUMN variation_orders.review_comment IS 'Comment provided by the reviewer (Client) when accepting or declining the variation order';
