```mermaid
erDiagram

        Role {
            CUSTOMER CUSTOMER
ADMIN ADMIN
OWNER OWNER
MANAGER MANAGER
SUPPORT SUPPORT
ANALYST ANALYST
        }
    


        RecordStatus {
            ACTIVE ACTIVE
INACTIVE INACTIVE
ARCHIVED ARCHIVED
DELETED DELETED
        }
    


        ProductVisibility {
            VISIBLE VISIBLE
HIDDEN HIDDEN
        }
    


        StockMovementReason {
            ORDER_CONFIRM ORDER_CONFIRM
ORDER_CANCEL_RELEASE ORDER_CANCEL_RELEASE
ORDER_REFUND_RELEASE ORDER_REFUND_RELEASE
MANUAL_RECEIVE MANUAL_RECEIVE
MANUAL_CORRECTION MANUAL_CORRECTION
MANUAL_WASTE MANUAL_WASTE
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
PENDING_VERIFICATION PENDING_VERIFICATION
PAID PAID
FAILED FAILED
REFUNDED REFUNDED
        }
    


        PaymentMethod {
            COD COD
CARD CARD
WALLET WALLET
E_WALLET_MANUAL E_WALLET_MANUAL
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
    


        WalletStatus {
            ACTIVE ACTIVE
SUSPENDED SUSPENDED
CLOSED CLOSED
        }
    


        WalletApplicationStatus {
            PENDING PENDING
APPROVED APPROVED
REJECTED REJECTED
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
    


        NotificationStatus {
            SCHEDULED SCHEDULED
SENT SENT
FAILED FAILED
        }
    
  "User" {
    String id "🗝️"
    String fullName 
    String email 
    String phone "❓"
    String avatarUrl "❓"
    String avatarPublicId "❓"
    String passwordHash "❓"
    String googleId "❓"
    AuthProvider authProvider 
    Boolean emailVerified 
    Boolean isSubscribedToNewsletter 
    Boolean marketingConsent 
    DateTime consentUpdatedAt "❓"
    Json consentHistory 
    String locale 
    String adminLocale 
    Role role 
    Boolean twoFactorEnabled 
    String twoFactorSecret "❓"
    Int sessionVersion 
    Boolean isActive 
    DateTime deletedAt "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "WalletAccount" {
    String id "🗝️"
    String currency 
    WalletStatus status 
    DateTime activatedAt "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "WalletApplication" {
    String id "🗝️"
    WalletApplicationStatus status 
    String fullName 
    String phone 
    String nationalId 
    DateTime dateOfBirth 
    String governorate 
    String area 
    String street 
    DateTime consentAt 
    String frontImagePublicId 
    String frontImageFormat "❓"
    String backImagePublicId 
    String backImageFormat "❓"
    String reviewedById "❓"
    DateTime reviewedAt "❓"
    String rejectionReason "❓"
    DateTime submittedAt 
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
    String nameAr "❓"
    String slug 
    String description "❓"
    String imageUrl "❓"
    Boolean isActive 
    RecordStatus status 
    DateTime archivedAt "❓"
    DateTime deletedAt "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "Product" {
    String id "🗝️"
    String name 
    String nameEn "❓"
    String nameAr "❓"
    String slug 
    String slugEn "❓"
    String slugAr "❓"
    String sku "❓"
    String description "❓"
    String shortDescription "❓"
    String shortDescEn "❓"
    String shortDescAr "❓"
    String longDescEn "❓"
    String longDescAr "❓"
    String prepNoteEn "❓"
    String prepNoteAr "❓"
    String cardBadgeEn "❓"
    String cardBadgeAr "❓"
    Decimal basePrice 
    Int basePricePiasters 
    DiscountType discountType 
    Decimal discountValue 
    Int discountValuePiasters 
    Decimal discountedPrice 
    Int costPerUnitPiasters 
    Int packagingCostPiasters 
    Int calories "❓"
    String allergens 
    String tags 
    ProductVisibility visibility 
    RecordStatus status 
    DateTime archivedAt "❓"
    DateTime deletedAt "❓"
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
    Int width "❓"
    Int height "❓"
    Int bytes "❓"
    String dominantColor "❓"
    String altEn "❓"
    String altAr "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "Ingredient" {
    String id "🗝️"
    String name 
    String nameEn "❓"
    String nameAr "❓"
    String description "❓"
    String unit 
    String unitLabelEn "❓"
    String unitLabelAr "❓"
    Int unitPricePiasters 
    Int costPerUnitPiasters 
    String imageUrl "❓"
    String cloudinaryPublicId "❓"
    Decimal stockQuantity 
    Decimal lowStockThreshold 
    Int shelfLifeDays 
    Boolean isActive 
    RecordStatus status 
    DateTime archivedAt "❓"
    DateTime deletedAt "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "ProductIngredient" {
    String id "🗝️"
    Decimal quantity 
    Decimal defaultQuantity 
    Decimal minQuantity 
    Decimal maxQuantity 
    Decimal step 
    Int sortOrder 
    String unit 
    Boolean isRequired 
    DateTime createdAt 
    DateTime updatedAt 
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
    Int unitPricePiasters 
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
    DateTime stockDeductedAt "❓"
    DateTime stockReleasedAt "❓"
    String lastUpdatedById "❓"
    Json statusTimeline 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "OrderItem" {
    String id "🗝️"
    String productName 
    String productNameEn "❓"
    String productNameAr "❓"
    Int quantity 
    Decimal unitPrice 
    Int basePriceSnapshotPiasters 
    Int unitPriceSnapshotPiasters 
    Int discountSnapshotPiasters 
    Json ingredientsSnapshot 
    String customizationData 
    Decimal subtotal 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "StockMovement" {
    String id "🗝️"
    String orderItemId "❓"
    Decimal delta 
    Decimal balanceAfter 
    StockMovementReason reason 
    String note "❓"
    String idempotencyKey "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "Payment" {
    String id "🗝️"
    Decimal amount 
    String currency 
    PaymentMethod method 
    PaymentStatus status 
    String transactionId "❓"
    String provider "❓"
    String providerOrderId "❓"
    DateTime paidAt "❓"
    String proofScreenshotUrl "❓"
    String rejectionReason "❓"
    String reviewedById "❓"
    DateTime reviewedAt "❓"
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
    String subjectEn "❓"
    String subjectAr "❓"
    String htmlBody 
    String bodyEn "❓"
    String bodyAr "❓"
    String placeholders 
    Boolean isSystem 
    Boolean isMarketing 
    DateTime archivedAt "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "EmailCampaign" {
    String id "🗝️"
    String adminUserId "❓"
    String audienceSource 
    Json audienceFilter "❓"
    Int totalRecipients 
    Int sentCount 
    Int failedCount 
    String status 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "SentEmail" {
    String id "🗝️"
    String recipientEmail 
    String subject "❓"
    String fromAddress "❓"
    String audienceSource "❓"
    String locale 
    EmailStatus status 
    Int retryCount 
    String providerMessageId "❓"
    String error "❓"
    DateTime sentAt "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "AdminAudit" {
    String id "🗝️"
    String adminName 
    String action 
    String entityType 
    String entityId 
    Json beforeJson "❓"
    Json afterJson "❓"
    String ip "❓"
    String userAgent "❓"
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "AppSettings" {
    String id "🗝️"
    String transactionalFromEmail 
    String transactionalFromName 
    String transactionalReplyTo 
    String marketingFromEmail 
    String marketingFromName 
    String ceoEmail 
    Boolean supportDomainVerified 
    Boolean helloDomainVerified 
    String dmarcPolicy 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "PushSubscription" {
    String id "🗝️"
    String endpoint 
    String p256dh 
    String auth 
    DateTime createdAt 
    }
  

  "NotificationTemplate" {
    String id "🗝️"
    String key 
    String title 
    String body 
    Boolean isSystem 
    DateTime createdAt 
    DateTime updatedAt 
    }
  

  "SentNotification" {
    String id "🗝️"
    NotificationStatus status 
    DateTime scheduledAt "❓"
    DateTime sentAt "❓"
    String error "❓"
    DateTime createdAt 
    }
  
    "User" |o--|| "AuthProvider" : "enum:authProvider"
    "User" |o--|| "Role" : "enum:role"
    "WalletAccount" |o--|| "WalletStatus" : "enum:status"
    "WalletAccount" |o--|| "User" : "user"
    "WalletAccount" |o--|o "WalletApplication" : "application"
    "WalletApplication" |o--|| "WalletApplicationStatus" : "enum:status"
    "WalletApplication" }o--|| "User" : "user"
    "WalletTransaction" |o--|| "WalletTransactionType" : "enum:type"
    "WalletTransaction" |o--|| "WalletTransactionDirection" : "enum:direction"
    "WalletTransaction" |o--|| "WalletTransactionStatus" : "enum:status"
    "WalletTransaction" }o--|| "WalletAccount" : "wallet"
    "Category" |o--|| "RecordStatus" : "enum:status"
    "Product" |o--|| "DiscountType" : "enum:discountType"
    "Product" |o--|| "ProductVisibility" : "enum:visibility"
    "Product" |o--|| "RecordStatus" : "enum:status"
    "Product" }o--|| "Category" : "category"
    "Product" }o--|o "User" : "updatedBy"
    "ProductImage" }o--|| "Product" : "product"
    "Ingredient" |o--|| "RecordStatus" : "enum:status"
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
    "Order" |o--|| "OrderStatus" : "enum:status"
    "Order" |o--|| "PaymentStatus" : "enum:paymentStatus"
    "Order" |o--|| "PaymentMethod" : "enum:paymentMethod"
    "Order" }o--|| "User" : "user"
    "Order" }o--|| "Address" : "address"
    "OrderItem" }o--|| "Order" : "order"
    "OrderItem" }o--|| "Product" : "product"
    "StockMovement" |o--|| "StockMovementReason" : "enum:reason"
    "StockMovement" }o--|| "Ingredient" : "ingredient"
    "StockMovement" }o--|o "Order" : "order"
    "StockMovement" }o--|o "User" : "adminUser"
    "Payment" |o--|| "PaymentMethod" : "enum:method"
    "Payment" |o--|| "PaymentStatus" : "enum:status"
    "Payment" }o--|| "Order" : "order"
    "PartnershipType" |o--|| "PartnershipTypeKey" : "enum:key"
    "PartnershipRequest" |o--|| "PartnershipTypeKey" : "enum:partnershipTypeKey"
    "PartnershipRequest" |o--|| "PartnershipRequestStatus" : "enum:status"
    "PartnershipRequest" }o--|o "PartnershipType" : "partnershipType"
    "VerificationCode" |o--|| "VerificationPurpose" : "enum:purpose"
    "VerificationCode" }o--|| "User" : "user"
    "EmailTemplate" }o--|o "User" : "updatedBy"
    "EmailCampaign" }o--|| "EmailTemplate" : "template"
    "SentEmail" |o--|| "EmailStatus" : "enum:status"
    "SentEmail" }o--|| "EmailTemplate" : "template"
    "SentEmail" }o--|o "EmailCampaign" : "campaign"
    "SentEmail" }o--|o "User" : "recipientUser"
    "SentEmail" }o--|o "User" : "adminUser"
    "AdminAudit" }o--|o "User" : "adminUser"
    "PushSubscription" }o--|o "User" : "user"
    "SentNotification" |o--|| "NotificationStatus" : "enum:status"
    "SentNotification" }o--|| "NotificationTemplate" : "template"
    "SentNotification" }o--|| "User" : "user"
```
