# Từ điển dữ liệu & ERD - LaptopShopDB

> Sinh tự động từ `database/01_schema.sql` (36 bảng). Không sửa tay - sửa comment trong file SQL rồi chạy lại `python tools/gen_dictionary.py`.

## 1. Sơ đồ quan hệ (ERD)

```mermaid
erDiagram
    Roles ||--o{ RolePermissions : "RoleId"
    Permissions ||--o{ RolePermissions : "PermissionId"
    Roles ||--o{ Accounts : "RoleId"
    Accounts ||--o{ Employees : "AccountId"
    Accounts |o--o{ Customers : "AccountId"
    MembershipTiers ||--o{ Customers : "TierId"
    Customers ||--o{ CustomerAddresses : "CustomerId"
    Accounts |o--o{ AuditLogs : "AccountId"
    Accounts ||--o{ PasswordResets : "AccountId"
    Accounts |o--o{ Sessions : "AccountId"
    Categories |o--o{ Categories : "ParentId"
    Categories ||--o{ Products : "CategoryId"
    Brands ||--o{ Products : "BrandId"
    Products ||--o{ ProductImages : "ProductId"
    Products ||--o{ ProductAttributeValues : "ProductId"
    Attributes ||--o{ ProductAttributeValues : "AttributeId"
    Categories ||--o{ CompatibilityRules : "MainCategoryId"
    Categories ||--o{ CompatibilityRules : "ComponentCategoryId"
    Attributes ||--o{ CompatibilityRules : "AttributeId"
    Suppliers ||--o{ GoodsReceipts : "SupplierId"
    Employees ||--o{ GoodsReceipts : "EmployeeId"
    GoodsReceipts ||--o{ GoodsReceiptDetails : "ReceiptId"
    Products ||--o{ GoodsReceiptDetails : "ProductId"
    Products ||--o{ ProductSerials : "ProductId"
    GoodsReceiptDetails ||--o{ ProductSerials : "ReceiptDetailId"
    Suppliers |o--o{ GoodsIssues : "SupplierId"
    Employees ||--o{ GoodsIssues : "EmployeeId"
    GoodsIssues ||--o{ GoodsIssueDetails : "IssueId"
    Products ||--o{ GoodsIssueDetails : "ProductId"
    GoodsIssueDetails ||--o{ GoodsIssueSerials : "IssueDetailId"
    ProductSerials ||--o{ GoodsIssueSerials : "SerialId"
    Customers ||--o{ Carts : "CustomerId"
    Carts ||--o{ CartItems : "CartId"
    Products ||--o{ CartItems : "ProductId"
    Customers ||--o{ Orders : "CustomerId"
    Employees |o--o{ Orders : "SalesEmployeeId"
    Promotions |o--o{ Orders : "PromotionId"
    Orders |o--o{ SepayTransactions : "OrderId"
    Orders ||--o{ OrderDetails : "OrderId"
    Products ||--o{ OrderDetails : "ProductId"
    OrderDetails ||--o{ OrderDetailSerials : "OrderDetailId"
    ProductSerials ||--o{ OrderDetailSerials : "SerialId"
    Orders ||--o{ Invoices : "OrderId"
    Employees ||--o{ Invoices : "IssuedByEmployee"
    ProductSerials ||--o{ Warranties : "SerialId"
    OrderDetails ||--o{ Warranties : "OrderDetailId"
    Customers ||--o{ Warranties : "CustomerId"
    Customers |o--o{ ChatConversations : "CustomerId"
    Products |o--o{ ChatConversations : "ProductId"
    Employees |o--o{ ChatConversations : "AssignedEmployeeId"
    ChatConversations ||--o{ ChatMessages : "ConversationId"
    Employees |o--o{ ChatMessages : "EmployeeId"
```

## 2. Danh sách bảng

| # | Bảng | Mô tả |
|---|------|-------|
| 1 | `Roles` | Vai trò trong hệ thống (ADMIN, SALES, WAREHOUSE, CUSTOMER) |
| 2 | `Permissions` | Danh mục quyền chi tiết (vd product.create, order.approve) |
| 3 | `RolePermissions` | Gán quyền cho vai trò (N-N) |
| 4 | `Accounts` | Tài khoản đăng nhập dùng chung (nhân viên, admin, khách hàng) |
| 5 | `Employees` | Hồ sơ nhân viên (quan hệ 1-1 với Accounts) |
| 6 | `MembershipTiers` | Hạng khách hàng thân thiết |
| 7 | `Customers` | Khách hàng (có thể có tài khoản online hoặc khách vãng lai) |
| 8 | `CustomerAddresses` | Sổ địa chỉ giao hàng của khách |
| 9 | `AuditLogs` | Nhật ký thao tác hệ thống (ai làm gì, lúc nào) |
| 10 | `PasswordResets` | Mã đặt lại mật khẩu gửi qua email (chỉ lưu bản băm SHA-256, dùng 1 lần, hết hạn nhanh) |
| 11 | `Sessions` | Phiên đăng nhập / giỏ hàng khách vãng lai (lưu trong SQL để restart server không mất phiên) |
| 12 | `Categories` | Danh mục sản phẩm nhiều cấp (Laptop > Gaming, Linh kiện > RAM...) |
| 13 | `Brands` | Thương hiệu |
| 14 | `Products` | Sản phẩm (laptop, linh kiện, phụ kiện) |
| 15 | `ProductImages` | Ảnh sản phẩm |
| 16 | `Attributes` | Danh mục thuộc tính kỹ thuật (CPU, RAM, chuẩn SSD...) - mô hình EAV |
| 17 | `ProductAttributeValues` | Giá trị thuộc tính của từng sản phẩm |
| 18 | `CompatibilityRules` | Luật tương thích (giá trị thuộc tính của linh kiện phải trùng với máy) |
| 19 | `Suppliers` | Nhà cung cấp / nhà phân phối |
| 20 | `GoodsReceipts` | Phiếu nhập kho |
| 21 | `GoodsReceiptDetails` | Chi tiết phiếu nhập |
| 22 | `ProductSerials` | Từng cá thể sản phẩm có Serial/IMEI (laptop, RAM, SSD...) |
| 23 | `GoodsIssues` | Phiếu xuất kho. Gồm xuất bán theo đơn hàng (Sale - tự lập khi duyệt đơn) và xuất không qua bán hàng (hàng hỏng/huỷ, trả nhà cung cấp - do thủ kho lập) |
| 24 | `GoodsIssueDetails` | Chi tiết phiếu xuất |
| 25 | `GoodsIssueSerials` | Serial cụ thể được chọn xuất cho từng dòng phiếu (chỉ với sản phẩm quản lý theo Serial) |
| 26 | `Carts` | Giỏ hàng (mỗi khách 1 giỏ) |
| 27 | `CartItems` | Sản phẩm trong giỏ |
| 28 | `Promotions` | Mã khuyến mãi / voucher |
| 29 | `Orders` | Đơn hàng |
| 30 | `SepayTransactions` | giao dịch chuyển khoản ngân hàng do SePay báo về qua webhook (đối soát đơn BankTransfer) |
| 31 | `OrderDetails` | Chi tiết đơn hàng |
| 32 | `OrderDetailSerials` | Serial cụ thể đã xuất bán cho từng dòng đơn (gán khi duyệt đơn) |
| 33 | `Invoices` | Hoá đơn bán hàng (phát hành khi duyệt đơn, lưu trữ, in lại được) |
| 34 | `Warranties` | Bảo hành điện tử theo từng Serial (tự tạo khi duyệt đơn) |
| 35 | `ChatConversations` | Hội thoại chat (khách đã đăng nhập hoặc khách vãng lai theo phiên) |
| 36 | `ChatMessages` | Tin nhắn trong hội thoại |

## 3. Mô tả chi tiết từng bảng

### Roles

Vai trò trong hệ thống (ADMIN, SALES, WAREHOUSE, CUSTOMER)

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `RoleId` | INT (IDENTITY) | Không | PK |  | Mã vai trò |
| `RoleCode` | VARCHAR(30) | Không |  |  | Mã code vai trò (ADMIN, SALES...) |
| `RoleName` | NVARCHAR(100) | Không |  |  | Tên hiển thị |
| `Description` | NVARCHAR(255) | Có |  |  | Mô tả |

**Unique:** (RoleCode)

### Permissions

Danh mục quyền chi tiết (vd product.create, order.approve)

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `PermissionId` | INT (IDENTITY) | Không | PK |  | Mã quyền |
| `PermCode` | VARCHAR(60) | Không |  |  | Mã quyền dạng module.action |
| `PermName` | NVARCHAR(150) | Không |  |  | Tên quyền |
| `ModuleName` | NVARCHAR(50) | Không |  |  | Nhóm chức năng |

**Unique:** (PermCode)

### RolePermissions

Gán quyền cho vai trò (N-N)

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `RoleId` | INT | Không | PK, FK → Roles |  | Vai trò |
| `PermissionId` | INT | Không | PK, FK → Permissions |  | Quyền |

### Accounts

Tài khoản đăng nhập dùng chung (nhân viên, admin, khách hàng)

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `AccountId` | INT (IDENTITY) | Không | PK |  | Mã tài khoản |
| `Username` | VARCHAR(50) | Không |  |  | Tên đăng nhập (duy nhất) |
| `Email` | VARCHAR(150) | Có |  |  | Email (duy nhất nếu có) |
| `PasswordHash` | VARCHAR(100) | Không |  |  | Mật khẩu đã băm bcrypt |
| `RoleId` | INT | Không | FK → Roles |  | Vai trò |
| `IsActive` | BIT | Không |  | 1 | 1 = hoạt động, 0 = khoá |
| `LastLoginAt` | DATETIME2(0) | Có |  |  | Lần đăng nhập gần nhất |
| `PasswordChangedAt` | DATETIME2(3) | Có |  |  | Lần đổi mật khẩu gần nhất (đổi mật khẩu thì các phiên đăng nhập cũ bị đăng xuất) |
| `CreatedAt` | DATETIME2(0) | Không |  | SYSDATETIME() | Ngày tạo |

**Unique:** (Username)

### Employees

Hồ sơ nhân viên (quan hệ 1-1 với Accounts)

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `EmployeeId` | INT (IDENTITY) | Không | PK |  | Mã nhân viên (khoá) |
| `AccountId` | INT | Không | FK → Accounts |  | Tài khoản đăng nhập |
| `EmployeeCode` | VARCHAR(20) | Không |  |  | Mã nhân viên hiển thị (NV001) |
| `FullName` | NVARCHAR(100) | Không |  |  | Họ tên |
| `Phone` | VARCHAR(15) | Có |  |  | Số điện thoại |
| `Gender` | TINYINT | Có |  |  | 0 = nữ, 1 = nam |
| `BirthDate` | DATE | Có |  |  | Ngày sinh |
| `Address` | NVARCHAR(255) | Có |  |  | Địa chỉ |
| `HireDate` | DATE | Không |  | CAST(SYSDATETIME() AS DATE) | Ngày vào làm |

**Unique:** (AccountId); (EmployeeCode)  
**Check:** `(Gender IN (0,1))`

### MembershipTiers

Hạng khách hàng thân thiết

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `TierId` | INT (IDENTITY) | Không | PK |  | Mã hạng |
| `TierName` | NVARCHAR(50) | Không |  |  | Tên hạng (Thường, Bạc, Vàng, Kim cương) |
| `MinPoints` | INT | Không |  |  | Điểm tối thiểu để đạt hạng |
| `DiscountPercent` | DECIMAL(5,2) | Không |  | 0 | % ưu đãi |

**Unique:** (TierName)  
**Check:** `(MinPoints >= 0)`; `(DiscountPercent BETWEEN 0 AND 100)`

### Customers

Khách hàng (có thể có tài khoản online hoặc khách vãng lai)

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `CustomerId` | INT (IDENTITY) | Không | PK |  | Mã khách hàng |
| `AccountId` | INT | Có | FK → Accounts |  | Tài khoản online (NULL = khách vãng lai) |
| `FullName` | NVARCHAR(100) | Không |  |  | Họ tên |
| `Phone` | VARCHAR(15) | Có |  |  | Số điện thoại (duy nhất nếu có; đăng ký/đăng nhập Google không bắt buộc, chỉ bắt buộc khi chốt đơn) |
| `Email` | VARCHAR(150) | Có |  |  | Email |
| `AvatarUrl` | NVARCHAR(500) | Có |  |  | Ảnh đại diện (đường dẫn /uploads/... hoặc ảnh Google) |
| `TierId` | INT | Không | FK → MembershipTiers | 1 | Hạng thân thiết |
| `LoyaltyPoints` | INT | Không |  | 0 | Điểm tích luỹ |
| `CompanyName` | NVARCHAR(200) | Có |  |  | Tên doanh nghiệp (xuất hoá đơn công ty) |
| `TaxCode` | VARCHAR(20) | Có |  |  | Mã số thuế |
| `CreatedAt` | DATETIME2(0) | Không |  | SYSDATETIME() | Ngày tạo |

**Check:** `(LoyaltyPoints >= 0)`

### CustomerAddresses

Sổ địa chỉ giao hàng của khách

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `AddressId` | INT (IDENTITY) | Không | PK |  | Mã địa chỉ |
| `CustomerId` | INT | Không | FK → Customers |  | Khách hàng |
| `ReceiverName` | NVARCHAR(100) | Không |  |  | Tên người nhận |
| `ReceiverPhone` | VARCHAR(15) | Không |  |  | SĐT người nhận |
| `AddressLine` | NVARCHAR(200) | Không |  |  | Số nhà, đường |
| `Ward` | NVARCHAR(100) | Có |  |  | Phường/Xã |
| `District` | NVARCHAR(100) | Có |  |  | Quận/Huyện |
| `Province` | NVARCHAR(100) | Không |  |  | Tỉnh/Thành phố |
| `IsDefault` | BIT | Không |  | 0 | Địa chỉ mặc định |

### AuditLogs

Nhật ký thao tác hệ thống (ai làm gì, lúc nào)

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `AuditId` | BIGINT (IDENTITY) | Không | PK |  | Mã log |
| `AccountId` | INT | Có | FK → Accounts |  | Người thực hiện (NULL = hệ thống) |
| `Action` | VARCHAR(50) | Không |  |  | Hành động (LOGIN, CREATE, UPDATE, DELETE...) |
| `EntityName` | VARCHAR(50) | Có |  |  | Đối tượng bị tác động (Product, Order...) |
| `EntityId` | VARCHAR(50) | Có |  |  | Khoá của đối tượng |
| `Detail` | NVARCHAR(1000) | Có |  |  | Chi tiết |
| `IpAddress` | VARCHAR(45) | Có |  |  | Địa chỉ IP |
| `CreatedAt` | DATETIME2(0) | Không |  | SYSDATETIME() | Thời điểm |

### PasswordResets

Mã đặt lại mật khẩu gửi qua email (chỉ lưu bản băm SHA-256, dùng 1 lần, hết hạn nhanh)

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `ResetId` | INT (IDENTITY) | Không | PK |  | Mã yêu cầu |
| `AccountId` | INT | Không | FK → Accounts |  | Tài khoản cần đặt lại mật khẩu |
| `TokenHash` | CHAR(64) | Không |  |  | SHA-256 (hex) của mã trong link email; không lưu mã gốc |
| `ExpiresAt` | DATETIME2(0) | Không |  |  | Hết hạn lúc |
| `UsedAt` | DATETIME2(0) | Có |  |  | Đã dùng / bị thay thế lúc (NULL = còn hiệu lực nếu chưa hết hạn) |
| `RequestIp` | VARCHAR(45) | Có |  |  | IP gửi yêu cầu (giới hạn tần suất) |
| `CreatedAt` | DATETIME2(0) | Không |  | SYSDATETIME() | Thời điểm yêu cầu |

**Unique:** (TokenHash)

### Sessions

Phiên đăng nhập / giỏ hàng khách vãng lai (lưu trong SQL để restart server không mất phiên)

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `SessionId` | VARCHAR(128) | Không | PK |  | Mã phiên (cookie connect.sid đã ký, bỏ phần chữ ký) |
| `AccountId` | INT | Có | FK → Accounts |  | Tài khoản đang đăng nhập trong phiên (NULL = khách chưa đăng nhập); xoá tài khoản thì xoá luôn phiên |
| `Data` | NVARCHAR(MAX) | Không |  |  | Nội dung phiên (JSON) |
| `ExpiresAt` | DATETIME2(0) | Không |  |  | Hết hạn lúc |

### Categories

Danh mục sản phẩm nhiều cấp (Laptop > Gaming, Linh kiện > RAM...)

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `CategoryId` | INT (IDENTITY) | Không | PK |  | Mã danh mục |
| `ParentId` | INT | Có | FK → Categories |  | Danh mục cha (NULL = gốc) |
| `CategoryName` | NVARCHAR(100) | Không |  |  | Tên danh mục |
| `Slug` | VARCHAR(120) | Không |  |  | Đường dẫn thân thiện URL |
| `SortOrder` | INT | Không |  | 0 | Thứ tự hiển thị |
| `IsActive` | BIT | Không |  | 1 | Đang sử dụng |

**Unique:** (Slug)

### Brands

Thương hiệu

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `BrandId` | INT (IDENTITY) | Không | PK |  | Mã thương hiệu |
| `BrandName` | NVARCHAR(100) | Không |  |  | Tên thương hiệu |
| `Country` | NVARCHAR(60) | Có |  |  | Quốc gia |
| `LogoUrl` | VARCHAR(300) | Có |  |  | Đường dẫn logo |
| `IsActive` | BIT | Không |  | 1 | Đang sử dụng |

**Unique:** (BrandName)

### Products

Sản phẩm (laptop, linh kiện, phụ kiện)

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `ProductId` | INT (IDENTITY) | Không | PK |  | Mã sản phẩm |
| `Sku` | VARCHAR(40) | Không |  |  | Mã SKU / mã model |
| `ProductName` | NVARCHAR(200) | Không |  |  | Tên sản phẩm |
| `Slug` | VARCHAR(220) | Không |  |  | Đường dẫn thân thiện URL |
| `CategoryId` | INT | Không | FK → Categories |  | Danh mục |
| `BrandId` | INT | Không | FK → Brands |  | Thương hiệu |
| `ShortDesc` | NVARCHAR(500) | Có |  |  | Mô tả ngắn |
| `Description` | NVARCHAR(MAX) | Có |  |  | Mô tả chi tiết |
| `CostPrice` | DECIMAL(18,0) | Không |  | 0 | Giá nhập gần nhất |
| `SalePrice` | DECIMAL(18,0) | Không |  |  | Giá bán niêm yết |
| `WarrantyMonths` | INT | Không |  | 12 | Bảo hành tiêu chuẩn (tháng) |
| `IsSerialTracked` | BIT | Không |  | 0 | 1 = quản lý theo Serial/IMEI |
| `IsActive` | BIT | Không |  | 1 | 1 = đang bán, 0 = ẩn |
| `QtyOnHand` | INT | Không |  | 0 | Tồn thực tế trong kho (gộp từ bảng Inventory cũ) |
| `QtyReserved` | INT | Không |  | 0 | Đã giữ chỗ cho đơn chờ duyệt |
| `ReorderLevel` | INT | Không |  | 3 | Ngưỡng cảnh báo sắp hết |
| `CreatedAt` | DATETIME2(0) | Không |  | SYSDATETIME() | Ngày tạo |
| `UpdatedAt` | DATETIME2(0) | Không |  | SYSDATETIME() | Ngày cập nhật |

**Unique:** (Sku); (Slug)  
**Check:** `(SalePrice >= 0 AND CostPrice >= 0)`; `(WarrantyMonths >= 0)`; `(QtyOnHand >= 0 AND QtyReserved >= 0 AND ReorderLevel >= 0 AND QtyReserved <= QtyOnHand)`

### ProductImages

Ảnh sản phẩm

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `ImageId` | INT (IDENTITY) | Không | PK |  | Mã ảnh |
| `ProductId` | INT | Không | FK → Products |  | Sản phẩm |
| `ImageUrl` | VARCHAR(500) | Không |  |  | Đường dẫn ảnh |
| `IsPrimary` | BIT | Không |  | 0 | Ảnh đại diện |
| `SortOrder` | INT | Không |  | 0 | Thứ tự |

### Attributes

Danh mục thuộc tính kỹ thuật (CPU, RAM, chuẩn SSD...) - mô hình EAV

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `AttributeId` | INT (IDENTITY) | Không | PK |  | Mã thuộc tính |
| `AttrCode` | VARCHAR(40) | Không |  |  | Mã code (CPU, RAM_TYPE...) |
| `AttrName` | NVARCHAR(100) | Không |  |  | Tên hiển thị |
| `Unit` | NVARCHAR(20) | Có |  |  | Đơn vị (GB, Hz, kg, inch) |
| `IsFilterable` | BIT | Không |  | 0 | Cho phép lọc ở trang cửa hàng |

**Unique:** (AttrCode)

### ProductAttributeValues

Giá trị thuộc tính của từng sản phẩm

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `ProductId` | INT | Không | PK, FK → Products |  | Sản phẩm |
| `AttributeId` | INT | Không | PK, FK → Attributes |  | Thuộc tính |
| `AttrValue` | NVARCHAR(200) | Không |  |  | Giá trị (vd: DDR5, 16GB) |

### CompatibilityRules

Luật tương thích (giá trị thuộc tính của linh kiện phải trùng với máy)

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `RuleId` | INT (IDENTITY) | Không | PK |  | Mã luật |
| `MainCategoryId` | INT | Không | FK → Categories |  | Danh mục sản phẩm chính (Laptop) |
| `ComponentCategoryId` | INT | Không | FK → Categories |  | Danh mục linh kiện (RAM, SSD) |
| `AttributeId` | INT | Không | FK → Attributes |  | Thuộc tính phải khớp (RAM_TYPE, SSD_INTERFACE) |
| `Description` | NVARCHAR(255) | Có |  |  | Diễn giải luật |

**Unique:** (MainCategoryId, ComponentCategoryId, AttributeId)

### Suppliers

Nhà cung cấp / nhà phân phối

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `SupplierId` | INT (IDENTITY) | Không | PK |  | Mã nhà cung cấp |
| `SupplierName` | NVARCHAR(200) | Không |  |  | Tên nhà cung cấp |
| `TaxCode` | VARCHAR(20) | Có |  |  | Mã số thuế |
| `ContactName` | NVARCHAR(100) | Có |  |  | Người liên hệ |
| `Phone` | VARCHAR(15) | Có |  |  | Điện thoại |
| `Email` | VARCHAR(150) | Có |  |  | Email |
| `Address` | NVARCHAR(255) | Có |  |  | Địa chỉ |
| `PaymentTermDays` | INT | Không |  | 30 | Hạn thanh toán (ngày) |
| `IsActive` | BIT | Không |  | 1 | Đang hợp tác |

**Check:** `(PaymentTermDays >= 0)`

### GoodsReceipts

Phiếu nhập kho

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `ReceiptId` | INT (IDENTITY) | Không | PK |  | Mã phiếu nhập |
| `ReceiptNo` | VARCHAR(20) | Không |  |  | Số phiếu (PN2609-00001) |
| `SupplierId` | INT | Không | FK → Suppliers |  | Nhà cung cấp |
| `EmployeeId` | INT | Không | FK → Employees |  | Nhân viên lập phiếu |
| `ReceiptDate` | DATETIME2(0) | Không |  | SYSDATETIME() | Ngày nhập |
| `Status` | VARCHAR(10) | Không |  | 'Draft' | Draft / Posted / Cancelled |
| `TotalAmount` | DECIMAL(18,0) | Không |  | 0 | Tổng tiền hàng |
| `PaidAmount` | DECIMAL(18,0) | Không |  | 0 | Đã thanh toán cho NCC |
| `DueDate` | DATE | Có |  |  | Hạn thanh toán |
| `Note` | NVARCHAR(255) | Có |  |  | Ghi chú |

**Unique:** (ReceiptNo)  
**Check:** `(Status IN ('Draft','Posted','Cancelled'))`; `(TotalAmount >= 0)`; `(PaidAmount >= 0 AND (PaidAmount <= TotalAmount OR Status = 'Draft'))`

### GoodsReceiptDetails

Chi tiết phiếu nhập

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `ReceiptDetailId` | INT (IDENTITY) | Không | PK |  | Mã dòng chi tiết |
| `ReceiptId` | INT | Không | FK → GoodsReceipts |  | Phiếu nhập |
| `ProductId` | INT | Không | FK → Products |  | Sản phẩm |
| `Quantity` | INT | Không |  |  | Số lượng nhập |
| `UnitCost` | DECIMAL(18,0) | Không |  |  | Đơn giá nhập |
| `LineTotal` | Computed | Không |  |  | Thành tiền (cột tính toán) |

**Unique:** (ReceiptId, ProductId)  
**Check:** `(Quantity > 0)`; `(UnitCost >= 0)`

### ProductSerials

Từng cá thể sản phẩm có Serial/IMEI (laptop, RAM, SSD...)

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `SerialId` | BIGINT (IDENTITY) | Không | PK |  | Mã cá thể |
| `ProductId` | INT | Không | FK → Products |  | Sản phẩm |
| `SerialNumber` | VARCHAR(60) | Không |  |  | Số Serial (duy nhất toàn hệ thống) |
| `Imei` | VARCHAR(20) | Có |  |  | IMEI (nếu có) |
| `Barcode` | VARCHAR(50) | Có |  |  | Mã vạch |
| `ReceiptDetailId` | INT | Không | FK → GoodsReceiptDetails |  | Nhập từ dòng phiếu nhập nào |
| `Status` | VARCHAR(12) | Không |  | 'Pending' | Pending/InStock/Sold/InWarranty/SentToVendor/Defective |

**Unique:** (SerialNumber)  
**Check:** `(Status IN ('Pending','InStock','Sold','InWarranty','SentToVendor','Defective'))`

### GoodsIssues

Phiếu xuất kho. Gồm xuất bán theo đơn hàng (Sale - tự lập khi duyệt đơn) và xuất không qua bán hàng (hàng hỏng/huỷ, trả nhà cung cấp - do thủ kho lập)

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `IssueId` | INT (IDENTITY) | Không | PK |  | Mã phiếu xuất |
| `IssueNo` | VARCHAR(20) | Không |  |  | Số phiếu (PX2611-00001) |
| `Reason` | VARCHAR(12) | Không |  |  | Lý do xuất: Sale (xuất bán theo đơn hàng) / Damaged (hàng hỏng/huỷ) / ReturnVendor (trả nhà cung cấp) |
| `SupplierId` | INT | Có | FK → Suppliers |  | Nhà cung cấp nhận hàng trả (bắt buộc khi ReturnVendor) |
| `OrderId` | INT | Có |  |  | Đơn hàng được xuất bán (bắt buộc khi Sale; mỗi đơn có tối đa một phiếu xuất bán) |
| `EmployeeId` | INT | Không | FK → Employees |  | Nhân viên lập phiếu |
| `IssueDate` | DATETIME2(0) | Không |  | SYSDATETIME() | Ngày xuất |
| `Status` | VARCHAR(10) | Không |  | 'Draft' | Draft / Posted / Cancelled |
| `Note` | NVARCHAR(255) | Có |  |  | Ghi chú |

**Unique:** (IssueNo)  
**Check:** `(Status IN ('Draft','Posted','Cancelled'))`; `(Reason IN ('Sale','Damaged','ReturnVendor'))`; `((Reason = 'Sale' AND OrderId IS NOT NULL AND SupplierId IS NULL)`

### GoodsIssueDetails

Chi tiết phiếu xuất

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `IssueDetailId` | INT (IDENTITY) | Không | PK |  | Mã dòng chi tiết |
| `IssueId` | INT | Không | FK → GoodsIssues |  | Phiếu xuất |
| `ProductId` | INT | Không | FK → Products |  | Sản phẩm |
| `Quantity` | INT | Không |  |  | Số lượng xuất |
| `UnitCost` | DECIMAL(18,0) | Không |  | 0 | Giá vốn tại thời điểm lập/chốt phiếu |
| `LineTotal` | Computed | Không |  |  | Giá trị xuất (cột tính toán) |

**Unique:** (IssueId, ProductId)  
**Check:** `(Quantity > 0)`; `(UnitCost >= 0)`

### GoodsIssueSerials

Serial cụ thể được chọn xuất cho từng dòng phiếu (chỉ với sản phẩm quản lý theo Serial)

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `IssueDetailId` | INT | Không | PK, FK → GoodsIssueDetails |  | Dòng chi tiết phiếu xuất |
| `SerialId` | BIGINT | Không | PK, FK → ProductSerials |  | Cá thể sản phẩm được xuất |

### Carts

Giỏ hàng (mỗi khách 1 giỏ)

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `CartId` | INT (IDENTITY) | Không | PK |  | Mã giỏ |
| `CustomerId` | INT | Không | FK → Customers |  | Khách hàng |
| `UpdatedAt` | DATETIME2(0) | Không |  | SYSDATETIME() | Cập nhật lần cuối |

**Unique:** (CustomerId)

### CartItems

Sản phẩm trong giỏ

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `CartId` | INT | Không | PK, FK → Carts |  | Giỏ hàng |
| `ProductId` | INT | Không | PK, FK → Products |  | Sản phẩm |
| `Quantity` | INT | Không |  |  | Số lượng |
| `AddedAt` | DATETIME2(0) | Không |  | SYSDATETIME() | Thời điểm thêm |

**Check:** `(Quantity BETWEEN 1 AND 99)`

### Promotions

Mã khuyến mãi / voucher

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `PromotionId` | INT (IDENTITY) | Không | PK |  | Mã khuyến mãi |
| `Code` | VARCHAR(30) | Không |  |  | Mã voucher nhập khi thanh toán |
| `PromoName` | NVARCHAR(150) | Không |  |  | Tên chương trình |
| `DiscountType` | VARCHAR(10) | Không |  |  | Percent (theo %) hoặc Amount (số tiền) |
| `DiscountValue` | DECIMAL(18,2) | Không |  |  | Giá trị giảm |
| `MinOrderAmount` | DECIMAL(18,0) | Không |  | 0 | Đơn tối thiểu để áp dụng |
| `MaxDiscount` | DECIMAL(18,0) | Có |  |  | Giảm tối đa (cho loại %) |
| `StartDate` | DATETIME2(0) | Không |  |  | Bắt đầu |
| `EndDate` | DATETIME2(0) | Không |  |  | Kết thúc |
| `UsageLimit` | INT | Có |  |  | Số lượt dùng tối đa (NULL = không giới hạn) |
| `UsedCount` | INT | Không |  | 0 | Đã dùng |
| `IsActive` | BIT | Không |  | 1 | Đang bật |

**Unique:** (Code)  
**Check:** `(DiscountType IN ('Percent','Amount'))`; `(DiscountValue > 0 AND (DiscountType = 'Amount' OR DiscountValue <= 100))`; `(MinOrderAmount >= 0)`; `(MaxDiscount IS NULL OR MaxDiscount >= 0)`; `(EndDate >= StartDate)`; `(UsedCount >= 0 AND (UsageLimit IS NULL OR UsedCount <= UsageLimit))`

### Orders

Đơn hàng

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `OrderId` | INT (IDENTITY) | Không | PK |  | Mã đơn |
| `OrderNo` | VARCHAR(20) | Không |  |  | Số đơn hiển thị (DH2609-00001) |
| `CustomerId` | INT | Không | FK → Customers |  | Khách đặt |
| `SalesEmployeeId` | INT | Có | FK → Employees |  | Nhân viên duyệt/xử lý |
| `PromotionId` | INT | Có | FK → Promotions |  | Khuyến mãi đã áp dụng |
| `Status` | VARCHAR(10) | Không |  | 'Pending' | Pending / Approved / Completed / Cancelled |
| `PaymentMethod` | VARCHAR(15) | Không |  |  | COD / BankTransfer / Card / Installment / Cash / Stripe |
| `PaymentStatus` | VARCHAR(13) | Không |  | 'Pending' | Pending / Paid / RefundPending / Refunded (gộp từ bảng Payments cũ) |
| `PaidAt` | DATETIME2(0) | Có |  |  | Thời điểm thanh toán |
| `ReceiverName` | NVARCHAR(100) | Không |  |  | Người nhận (snapshot) |
| `ReceiverPhone` | VARCHAR(15) | Không |  |  | SĐT nhận (snapshot) |
| `ReceiverEmail` | VARCHAR(150) | Có |  |  | Email nhận thông báo/mã đơn (khách vãng lai bắt buộc nhập ở bước chốt đơn) |
| `ShippingAddress` | NVARCHAR(600) | Không |  |  | Địa chỉ giao (snapshot) /// ghép từ AddressLine + Ward + District + Province (tổng 500 ký tự) |
| `Subtotal` | DECIMAL(18,0) | Không |  |  | Tổng tiền hàng |
| `DiscountAmount` | DECIMAL(18,0) | Không |  | 0 | Giảm giá |
| `ShippingFee` | DECIMAL(18,0) | Không |  | 0 | Phí vận chuyển |
| `VatRate` | DECIMAL(5,2) | Không |  | 10 | Thuế suất VAT (%) |
| `VatAmount` | Computed | Không |  |  | Tiền VAT (cột tính toán) |
| `TotalAmount` | Computed | Không |  |  | Tổng thanh toán (cột tính toán) |
| `Note` | NVARCHAR(500) | Có |  |  | Ghi chú của khách |
| `CancelReason` | NVARCHAR(255) | Có |  |  | Lý do huỷ |
| `CreatedAt` | DATETIME2(0) | Không |  | SYSDATETIME() | Ngày đặt |
| `ApprovedAt` | DATETIME2(0) | Có |  |  | Ngày duyệt |
| `CompletedAt` | DATETIME2(0) | Có |  |  | Ngày hoàn tất giao hàng |
| `CancelledAt` | DATETIME2(0) | Có |  |  | Ngày huỷ |

**Unique:** (OrderNo)  
**Check:** `(Status IN ('Pending','Approved','Completed','Cancelled'))`; `(PaymentMethod IN ('COD','BankTransfer','Card','Installment','Cash','Stripe'))`; `(PaymentStatus IN ('Pending','Paid','RefundPending','Refunded'))`; `(Subtotal >= 0 AND DiscountAmount >= 0 AND DiscountAmount <= Subtotal AND ShippingFee >= 0)`; `(VatRate >= 0 AND VatRate <= 100)`

### SepayTransactions

giao dịch chuyển khoản ngân hàng do SePay báo về qua webhook (đối soát đơn BankTransfer)

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `SepayId` | VARCHAR(64) | Không | PK |  | Mã giao dịch phía SePay (số của webhook, UUID của API v2) - khoá chống xử lý trùng |
| `OrderId` | INT | Có | FK → Orders |  | Đơn khớp theo nội dung chuyển khoản (NULL = không khớp đơn nào) |
| `Gateway` | NVARCHAR(50) | Có |  |  | Ngân hàng (Vietcombank, MBBank...) |
| `AccountNumber` | VARCHAR(30) | Có |  |  | Số tài khoản nhận |
| `Amount` | DECIMAL(18,0) | Không |  |  | Số tiền vào tài khoản |
| `Content` | NVARCHAR(500) | Có |  |  | Nội dung chuyển khoản gốc |
| `ReferenceCode` | VARCHAR(100) | Có |  |  | Mã tham chiếu của ngân hàng |
| `TransactionDate` | DATETIME2(0) | Có |  |  | Thời điểm giao dịch tại ngân hàng |
| `MatchStatus` | VARCHAR(13) | Không |  |  | Paid / RefundPending / Underpaid / AlreadyPaid / WrongMethod / NoOrder |
| `ReceivedAt` | DATETIME2(0) | Không |  | SYSDATETIME() | Lúc hệ thống nhận webhook |

**Check:** `(MatchStatus IN ('Paid','RefundPending','Underpaid','AlreadyPaid','WrongMethod','NoOrder'))`

### OrderDetails

Chi tiết đơn hàng

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `OrderDetailId` | INT (IDENTITY) | Không | PK |  | Mã dòng chi tiết |
| `OrderId` | INT | Không | FK → Orders |  | Đơn hàng |
| `ProductId` | INT | Không | FK → Products |  | Sản phẩm |
| `Quantity` | INT | Không |  |  | Số lượng |
| `UnitPrice` | DECIMAL(18,0) | Không |  |  | Đơn giá bán tại thời điểm đặt |
| `CostPrice` | DECIMAL(18,0) | Không |  |  | Giá vốn tại thời điểm đặt (tính lợi nhuận) |
| `WarrantyMonths` | INT | Không |  |  | Số tháng bảo hành áp dụng |
| `LineTotal` | Computed | Không |  |  | Thành tiền (cột tính toán) |

**Unique:** (OrderId, ProductId)  
**Check:** `(Quantity > 0)`; `(UnitPrice >= 0 AND CostPrice >= 0 AND WarrantyMonths >= 0)`

### OrderDetailSerials

Serial cụ thể đã xuất bán cho từng dòng đơn (gán khi duyệt đơn)

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `OrderDetailId` | INT | Không | PK, FK → OrderDetails |  | Dòng chi tiết đơn |
| `SerialId` | BIGINT | Không | PK, FK → ProductSerials |  | Cá thể sản phẩm đã bán |

### Invoices

Hoá đơn bán hàng (phát hành khi duyệt đơn, lưu trữ, in lại được)

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `InvoiceId` | INT (IDENTITY) | Không | PK |  | Mã hoá đơn |
| `InvoiceNo` | VARCHAR(20) | Không |  |  | Số hoá đơn (HD2609-00001) |
| `OrderId` | INT | Không | FK → Orders |  | Đơn hàng (1 đơn - 1 hoá đơn) |
| `IssuedByEmployee` | INT | Không | FK → Employees |  | Nhân viên phát hành |
| `IssuedAt` | DATETIME2(0) | Không |  | SYSDATETIME() | Ngày phát hành |
| `BuyerName` | NVARCHAR(100) | Không |  |  | Tên người mua |
| `BuyerCompany` | NVARCHAR(200) | Có |  |  | Tên đơn vị (nếu xuất công ty) |
| `BuyerTaxCode` | VARCHAR(20) | Có |  |  | MST người mua |
| `BuyerAddress` | NVARCHAR(600) | Không |  |  | Địa chỉ người mua |
| `SubtotalAmount` | DECIMAL(18,0) | Không |  |  | Tiền hàng |
| `DiscountAmount` | DECIMAL(18,0) | Không |  |  | Giảm giá |
| `VatAmount` | DECIMAL(18,0) | Không |  |  | Tiền VAT |
| `TotalAmount` | DECIMAL(18,0) | Không |  |  | Tổng thanh toán |
| `PrintCount` | INT | Không |  | 0 | Số lần đã in |
| `Status` | VARCHAR(10) | Không |  | 'Issued' | Issued / Voided |

**Unique:** (InvoiceNo); (OrderId)  
**Check:** `(Status IN ('Issued','Voided'))`; `(SubtotalAmount >= 0 AND DiscountAmount >= 0 AND VatAmount >= 0 AND TotalAmount >= 0)`

### Warranties

Bảo hành điện tử theo từng Serial (tự tạo khi duyệt đơn)

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `WarrantyId` | INT (IDENTITY) | Không | PK |  | Mã bảo hành |
| `SerialId` | BIGINT | Không | FK → ProductSerials |  | Cá thể được bảo hành |
| `OrderDetailId` | INT | Không | FK → OrderDetails |  | Dòng đơn hàng đã bán |
| `CustomerId` | INT | Không | FK → Customers |  | Khách hàng sở hữu |
| `StartDate` | DATE | Không |  |  | Ngày bắt đầu |
| `EndDate` | DATE | Không |  |  | Ngày hết hạn |
| `Status` | VARCHAR(10) | Không |  | 'Active' | Active / Voided |

**Unique:** (SerialId, OrderDetailId)  
**Check:** `(EndDate >= StartDate)`; `(Status IN ('Active','Voided'))`

### ChatConversations

Hội thoại chat (khách đã đăng nhập hoặc khách vãng lai theo phiên)

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `ConversationId` | INT (IDENTITY) | Không | PK |  | Mã hội thoại |
| `CustomerId` | INT | Có | FK → Customers |  | Khách hàng (NULL = khách vãng lai) |
| `GuestName` | NVARCHAR(100) | Có |  |  | Tên khách vãng lai tự nhập |
| `ProductId` | INT | Có | FK → Products |  | Sản phẩm khách đang hỏi (từ trang chi tiết) |
| `Status` | VARCHAR(10) | Không |  | 'Open' | Open / Closed |
| `AssignedEmployeeId` | INT | Có | FK → Employees |  | Nhân viên đã nhận hội thoại |
| `AiEnabled` | BIT | Không |  | 1 | Cho phép AI tự trả lời khi nhân viên chưa phản hồi |
| `NeedsHuman` | BIT | Không |  | 0 | Khách bấm "Gặp nhân viên" (AI dừng, nhân viên ưu tiên xử lý) |
| `AiLockAt` | DATETIME2(3) | Có |  |  | Mốc AI đang soạn câu trả lời (chống trả lời trùng) |
| `AiReplyCount` | INT | Không |  | 0 | Số lần AI đã trả lời (giới hạn chi phí) |
| `StaffReadUpTo` | INT | Không |  | 0 | Nhân viên đã đọc đến tin nhắn số |
| `CustomerReadUpTo` | INT | Không |  | 0 | Khách đã đọc đến tin nhắn số |
| `CreatedAt` | DATETIME2(0) | Không |  | SYSDATETIME() | Bắt đầu lúc |
| `LastMessageAt` | DATETIME2(3) | Không |  | SYSDATETIME() | Tin nhắn gần nhất lúc |

**Check:** `(Status IN ('Open','Closed'))`

### ChatMessages

Tin nhắn trong hội thoại

| Cột | Kiểu | Null | Khoá | Mặc định | Mô tả |
|-----|------|------|------|----------|-------|
| `MessageId` | INT (IDENTITY) | Không | PK |  | Mã tin nhắn (tăng dần, dùng làm mốc "đã đọc") |
| `ConversationId` | INT | Không | FK → ChatConversations |  | Hội thoại |
| `SenderType` | VARCHAR(8) | Không |  |  | Customer (khách) / Staff (nhân viên) / AI (trợ lý tự động) |
| `EmployeeId` | INT | Có | FK → Employees |  | Nhân viên gửi (khi SenderType = Staff) |
| `Body` | NVARCHAR(1000) | Không |  |  | Nội dung (văn bản thuần) |
| `CreatedAt` | DATETIME2(3) | Không |  | SYSDATETIME() | Gửi lúc |

**Check:** `(SenderType IN ('Customer','Staff','AI'))`
