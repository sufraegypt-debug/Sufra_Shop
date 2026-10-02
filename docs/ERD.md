```mermaid
erDiagram

        Role {
            CUSTOMER CUSTOMER
ADMIN ADMIN
        }
    


        AuthProvider {
            LOCAL LOCAL
GOOGLE GOOGLE
        }
    


        DiscountType {
            PERCENTAGE PERCENTAGE
FIXED FIXED
NONE NONE
        }
    


        CustomizationType {
            SINGLE SINGLE
MULTI MULTI
        }
    


        OrderStatus {
            PENDING PENDING
CONFIRMED CONFIRMED
PREPARING PREPARING
READY READY
OUT_FOR_DELIVERY OUT_FOR_DELIVERY
DELIVERED DELIVERED
CANCELLED CANCELLED
        }
    


        PaymentStatus {
            PENDING PENDING
PROCESSING PROCESSING
PAID PAID
FAILED FAILED
REFUNDED REFUNDED
        }
    


        PaymentMethod {
            COD COD
CARD CARD
WALLET WALLET
        }
    


        PartnershipRequestStatus {
            NEW NEW
IN_REVIEW IN_REVIEW
CONTACTED CONTACTED
QUALIFIED QUALIFIED
CONVERTED CONVERTED
REJECTED REJECTED
CLOSED CLOSED
        }
    


        PartnershipTypeKey {
            EMPLOYEE_PERKS EMPLOYEE_PERKS
STUDENT_HOUSING_UNIVERSITIES STUDENT_HOUSING_UNIVERSITIES
HOSPITALITY_HOTELS HOSPITALITY_HOTELS
RETAIL_SUPERMARKETS RETAIL_SUPERMARKETS
RESIDENTIAL_COMMUNITIES RESIDENTIAL_COMMUNITIES
CORPORATE_WORKPLACE CORPORATE_WORKPLACE
STRATEGIC_DISTRIBUTION STRATEGIC_DISTRIBUTION
        }
    


        WalletTransactionType {
            TOP_UP TOP_UP
ORDER_PAYMENT ORDER_PAYMENT
REFUND REFUND
PROMO_CREDIT PROMO_CREDIT
        }
    


        WalletTransactionDirection {
            CREDIT CREDIT
DEBIT DEBIT
        }
    


        WalletTransactionStatus {
            PENDING PENDING
COMPLETED COMPLETED
FAILED FAILED
REVERSED REVERSED
        }
    


        IngredientCategory {
            PROTEIN PROTEIN
VEGETABLE VEGETABLE
CARB CARB
SAUCE SAUCE
SPICE SPICE
DAIRY DAIRY
OTHER OTHER
        }
    


        DietaryTag {
            NONE NONE
VEGETARIAN VEGETARIAN
VEGAN VEGAN
NO_RED_MEAT NO_RED_MEAT
NO_SEAFOOD NO_SEAFOOD
        }
    


        SubscriptionFrequency {
            WEEKLY WEEKLY
BIWEEKLY BIWEEKLY
MONTHLY MONTHLY
        }
    


        SubscriptionStatus {
            ACTIVE ACTIVE
PAUSED PAUSED
CANCELLED CANCELLED
        }
    


        VerificationPurpose {
            SIGNUP_VERIFICATION SIGNUP_VERIFICATION
PASSWORD_RESET PASSWORD_RESET
        }
    


        EmailStatus {
            QUEUED QUEUED
SENT SENT
FAILED FAILED
BOUNCED BOUNCED
        }
    
  "User" {
    String id "🗝️"
    String fullName 
    String email 
    String phone "❓"
    String passwordHash "❓"
    String googleId "❓"
    AuthProvider authProvider 
    Boolean emailVerified 
    Boolean isSubscribedToNewsletter 
    Role role 
    Boolean isActive 
    DateTime deletedAt "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "WalletAccount" {
    String id "🗝️"
    String currency 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "WalletTransaction" {
    String id "🗝️"
    Decimal amount 
    WalletTransactionType type 
    WalletTransactionDirection direction 
    WalletTransactionStatus status 
    String referenceId "❓"
    String description "❓"
    String idempotencyKey "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "Category" {
    String id "🗝️"
    String name 
    String slug 
    String description "❓"
    String imageUrl "❓"
    Boolean isActive 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "Product" {
    String id "🗝️"
    String name 
    String slug 
    String description "❓"
    String shortDescription "❓"
    Decimal basePrice 
    DiscountType discountType 
    Decimal discountValue 
    Decimal discountedPrice 
    String imageUrl "❓"
    Int prepTime 
    Int servingsDefault 
    Boolean isFeatured 
    Boolean isActive 
    String recipeVideoProvider "❓"
    String recipeVideoId "❓"
    String recipeVideoUrl "❓"
    String recipeImageUrl "❓"
    String recipeSteps "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "ProductImage" {
    String id "🗝️"
    String imageUrl 
    String cloudinaryPublicId "❓"
    Boolean isPrimary 
    Int displayOrder 
    DateTime createdAt 
    }
  

  "Ingredient" {
    String id "🗝️"
    String name 
    String description "❓"
    String unit 
    String imageUrl "❓"
    String cloudinaryPublicId "❓"
    Decimal stockQuantity 
    Int shelfLifeDays 
    IngredientCategory category 
    Boolean isActive 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "ProductIngredient" {
    String id "🗝️"
    Decimal quantity 
    String unit 
    Boolean isRequired 
    }
  

  "CustomizationGroup" {
    String id "🗝️"
    String name 
    CustomizationType type 
    Boolean isRequired 
    }
  

  "CustomizationOption" {
    String id "🗝️"
    String name 
    Decimal priceModifier 
    }
  

  "ProductCustomizationGroup" {
    String id "🗝️"
    }
  

  "Cart" {
    String id "🗝️"
    String sessionId "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "CartItem" {
    String id "🗝️"
    Int quantity 
    Decimal unitPrice 
    String customizationData 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "Address" {
    String id "🗝️"
    String fullName 
    String phone 
    String governorate 
    String city 
    String area 
    String street 
    String building 
    String floor "❓"
    String apartment "❓"
    String notes "❓"
    Boolean isDefault 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "UserFoodPreference" {
    String id "🗝️"
    DietaryTag dietaryTag 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "UserDislikedIngredient" {
    String id "🗝️"
    }
  

  "UserPreferredProtein" {
    String id "🗝️"
    }
  

  "SubscriptionPlan" {
    String id "🗝️"
    Int adultsCount 
    Int kidsCount 
    Int mealsPerWeek 
    Int deliveryDayOfWeek 
    SubscriptionFrequency frequency 
    SubscriptionStatus status 
    PaymentMethod paymentMethod 
    DateTime startDate 
    DateTime nextDeliveryDate 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "SubscriptionMealSelection" {
    String id "🗝️"
    DateTime cycleDate 
    Int quantity 
    }
  

  "Order" {
    String id "🗝️"
    String orderNumber 
    OrderStatus status 
    Decimal subtotal 
    Decimal deliveryFee 
    Decimal discount 
    Decimal total 
    PaymentStatus paymentStatus 
    PaymentMethod paymentMethod 
    String shippingAddressSnapshot "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "OrderItem" {
    String id "🗝️"
    String productName 
    Int quantity 
    Decimal unitPrice 
    String customizationData 
    Decimal subtotal 
    }
  

  "Payment" {
    String id "🗝️"
    Decimal amount 
    String currency 
    PaymentMethod method 
    PaymentStatus status 
    String transactionId "❓"
    String provider "❓"
    DateTime paidAt "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "NewsletterSubscriber" {
    String id "🗝️"
    String email 
    DateTime subscribedAt 
    Boolean isActive 
    }
  

  "PartnershipType" {
    String id "🗝️"
    PartnershipTypeKey key 
    String name 
    String description 
    Int displayOrder 
    Boolean isActive 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "PartnershipRequest" {
    String id "🗝️"
    PartnershipTypeKey partnershipTypeKey 
    String organizationName 
    String industry "❓"
    String organizationSize "❓"
    String organizationWebsite "❓"
    String contactName 
    String jobTitle "❓"
    String email 
    String phone 
    String city "❓"
    String message "❓"
    PartnershipRequestStatus status 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "VerificationCode" {
    String id "🗝️"
    String channel 
    String code 
    VerificationPurpose purpose 
    Int attempts 
    Int maxAttempts 
    DateTime expiresAt 
    DateTime consumedAt "❓"
    DateTime createdAt 
    }
  

  "EmailTemplate" {
    String id "🗝️"
    String key 
    String name 
    String subject 
    String htmlBody 
    Boolean isSystem 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "SentEmail" {
    String id "🗝️"
    String recipientEmail 
    EmailStatus status 
    String providerMessageId "❓"
    String error "❓"
    DateTime sentAt "❓"
    DateTime createdAt 
    }
  
    "User" |o--|| "AuthProvider" : "enum:authProvider"
    "User" |o--|| "Role" : "enum:role"
    "WalletAccount" |o--|| "User" : "user"
    "WalletTransaction" |o--|| "WalletTransactionType" : "enum:type"
    "WalletTransaction" |o--|| "WalletTransactionDirection" : "enum:direction"
    "WalletTransaction" |o--|| "WalletTransactionStatus" : "enum:status"
    "WalletTransaction" }o--|| "WalletAccount" : "wallet"
    "Product" |o--|| "DiscountType" : "enum:discountType"
    "Product" }o--|| "Category" : "category"
    "ProductImage" }o--|| "Product" : "product"
    "Ingredient" |o--|| "IngredientCategory" : "enum:category"
    "ProductIngredient" }o--|| "Product" : "product"
    "ProductIngredient" }o--|| "Ingredient" : "ingredient"
    "CustomizationGroup" |o--|| "CustomizationType" : "enum:type"
    "CustomizationOption" }o--|| "CustomizationGroup" : "group"
    "ProductCustomizationGroup" }o--|| "Product" : "product"
    "ProductCustomizationGroup" }o--|| "CustomizationGroup" : "group"
    "Cart" }o--|o "User" : "user"
    "CartItem" }o--|| "Cart" : "cart"
    "CartItem" }o--|| "Product" : "product"
    "Address" }o--|| "User" : "user"
    "UserFoodPreference" |o--|| "DietaryTag" : "enum:dietaryTag"
    "UserFoodPreference" |o--|| "User" : "user"
    "UserDislikedIngredient" }o--|| "UserFoodPreference" : "preference"
    "UserDislikedIngredient" }o--|| "Ingredient" : "ingredient"
    "UserPreferredProtein" }o--|| "UserFoodPreference" : "preference"
    "UserPreferredProtein" }o--|| "Ingredient" : "ingredient"
    "SubscriptionPlan" |o--|| "SubscriptionFrequency" : "enum:frequency"
    "SubscriptionPlan" |o--|| "SubscriptionStatus" : "enum:status"
    "SubscriptionPlan" |o--|| "PaymentMethod" : "enum:paymentMethod"
    "SubscriptionPlan" }o--|| "User" : "user"
    "SubscriptionPlan" }o--|| "Address" : "address"
    "SubscriptionMealSelection" }o--|| "SubscriptionPlan" : "subscriptionPlan"
    "SubscriptionMealSelection" }o--|| "Product" : "product"
    "Order" |o--|| "OrderStatus" : "enum:status"
    "Order" |o--|| "PaymentStatus" : "enum:paymentStatus"
    "Order" |o--|| "PaymentMethod" : "enum:paymentMethod"
    "Order" }o--|| "User" : "user"
    "Order" }o--|| "Address" : "address"
    "OrderItem" }o--|| "Order" : "order"
    "OrderItem" }o--|| "Product" : "product"
    "Payment" |o--|| "PaymentMethod" : "enum:method"
    "Payment" |o--|| "PaymentStatus" : "enum:status"
    "Payment" }o--|| "Order" : "order"
    "PartnershipType" |o--|| "PartnershipTypeKey" : "enum:key"
    "PartnershipRequest" |o--|| "PartnershipTypeKey" : "enum:partnershipTypeKey"
    "PartnershipRequest" |o--|| "PartnershipRequestStatus" : "enum:status"
    "PartnershipRequest" }o--|o "PartnershipType" : "partnershipType"
    "VerificationCode" |o--|| "VerificationPurpose" : "enum:purpose"
    "VerificationCode" }o--|| "User" : "user"
    "SentEmail" |o--|| "EmailStatus" : "enum:status"
    "SentEmail" }o--|| "EmailTemplate" : "template"
    "SentEmail" }o--|o "User" : "recipientUser"
```
