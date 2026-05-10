-- ============================================================
--  CarMatrix - Consolidated Setup Script (MSSQL)
--  Fixes & extends the original ProjectSQLQuery1 / 2 / UpdateSp
--
--  Run this ONCE on a fresh SQL Server instance.
--  This file replaces the older fragmented SQL scripts.
--
--  What this fixes vs original files:
--    * Removes "auto-clone car on booking" bug (sp_CreateBooking)
--    * STRING_SPLIT for service_ids (no substring collision)
--    * Real admin password hash (login: admin@carmatrix.com / Admin@123)
--    * vw_BookingDetails now exposes car_id (so frontend reviews work)
--    * Adds Community Car Sharing: Car_Owners, Owner_Earnings
--    * Adds owner_id + listing_status columns on Cars
--    * Revenue SP field-names match frontend
--    * Driver entity is linked through Bookings only (not Cars)
-- ============================================================

USE master;
GO

IF EXISTS (SELECT name FROM sys.databases WHERE name = 'CarMatrix')
BEGIN
    ALTER DATABASE CarMatrix SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE CarMatrix;
END
GO

CREATE DATABASE CarMatrix;
GO
USE CarMatrix;
GO

-- ============================================================
--  SECTION 1 - TABLES (in dependency order)
-- ============================================================

CREATE TABLE Car_Status (
    status_id   INT          IDENTITY(1,1) PRIMARY KEY,
    status_name VARCHAR(50)  NOT NULL UNIQUE
        CONSTRAINT CK_CarStatus_Name
            CHECK (status_name IN ('Available','Booked','Under Maintenance','Reserved'))
);
GO

CREATE TABLE Car_Categories (
    category_id   INT          IDENTITY(1,1) PRIMARY KEY,
    category_name VARCHAR(100) NOT NULL UNIQUE
);
GO

CREATE TABLE Extra_Services (
    service_id        INT           IDENTITY(1,1) PRIMARY KEY,
    service_name      VARCHAR(100)  NOT NULL,
    service_cost_type VARCHAR(20)   NOT NULL
        CONSTRAINT CK_Service_CostType
            CHECK (service_cost_type IN ('Fixed','PerDay')),
    service_cost      DECIMAL(10,2) NOT NULL
        CONSTRAINT CK_Service_Cost CHECK (service_cost >= 0)
);
GO

CREATE TABLE Users (
    user_id           INT           IDENTITY(1,1) PRIMARY KEY,
    name              VARCHAR(100)  NOT NULL,
    email             VARCHAR(150)  NOT NULL UNIQUE,
    phone             VARCHAR(20)   NOT NULL,
    cnic              VARCHAR(20)   NOT NULL UNIQUE,
    password_hash     VARCHAR(255)  NOT NULL,
    role              VARCHAR(20)   NOT NULL,
    registration_date DATE          NOT NULL DEFAULT CAST(GETDATE() AS DATE),
    is_active         BIT           NOT NULL DEFAULT 1,
    CONSTRAINT CK_Users_Role  CHECK (role IN ('Customer','Admin','Driver')),
    CONSTRAINT CK_Users_Phone CHECK (phone LIKE '0[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]')
);
GO

CREATE TABLE Customers (
    customer_id             INT          IDENTITY(1,1) PRIMARY KEY,
    user_id                 INT          NOT NULL UNIQUE,
    driving_license_number  VARCHAR(50)  NULL,
    license_upload_path     VARCHAR(255) NULL,
    student_status          BIT          NOT NULL DEFAULT 0,
    CONSTRAINT FK_Customers_Users
        FOREIGN KEY (user_id) REFERENCES Users(user_id) ON DELETE CASCADE
);
GO

CREATE TABLE Admins (
    admin_id    INT         IDENTITY(1,1) PRIMARY KEY,
    user_id     INT         NOT NULL UNIQUE,
    admin_level VARCHAR(50) NOT NULL DEFAULT 'Staff'
        CONSTRAINT CK_Admins_Level
            CHECK (admin_level IN ('SuperAdmin','Manager','Staff')),
    CONSTRAINT FK_Admins_Users
        FOREIGN KEY (user_id) REFERENCES Users(user_id) ON DELETE CASCADE
);
GO

-- Community Car Sharing: a Customer can additionally register as an Owner
CREATE TABLE Car_Owners (
    owner_id          INT           IDENTITY(1,1) PRIMARY KEY,
    user_id           INT           NOT NULL UNIQUE,
    bank_account      VARCHAR(50)   NULL,
    commission_rate   DECIMAL(5,2)  NOT NULL DEFAULT 15.00, -- platform takes 15%
    total_earnings    DECIMAL(12,2) NOT NULL DEFAULT 0,
    is_verified       BIT           NOT NULL DEFAULT 0,
    created_at        DATETIME      NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_Owners_Users
        FOREIGN KEY (user_id) REFERENCES Users(user_id) ON DELETE CASCADE,
    CONSTRAINT CK_Owner_Commission CHECK (commission_rate BETWEEN 0 AND 100)
);
GO

CREATE TABLE Drivers (
    driver_id           INT           IDENTITY(1,1) PRIMARY KEY,
    user_id             INT           NULL UNIQUE,
    name                VARCHAR(100)  NOT NULL,
    phone               VARCHAR(20)   NOT NULL UNIQUE,
    license_number      VARCHAR(50)   NOT NULL UNIQUE,
    availability_status VARCHAR(20)   NOT NULL DEFAULT 'Available'
        CONSTRAINT CK_Driver_Status
            CHECK (availability_status IN ('Available','On Trip','Inactive')),
    charge_per_day      DECIMAL(10,2) NOT NULL
        CONSTRAINT CK_Driver_Charge CHECK (charge_per_day >= 0),
    CONSTRAINT FK_Drivers_Users  FOREIGN KEY (user_id) REFERENCES Users(user_id),
    CONSTRAINT CK_Drivers_Phone  CHECK (phone LIKE '0[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]')
);
GO

-- Cars: each car is either platform-owned (admin_id set, owner_id NULL)
-- or community-owned (owner_id set). listing_status governs visibility.
CREATE TABLE Cars (
    car_id            INT           IDENTITY(1,1) PRIMARY KEY,
    category_id       INT           NOT NULL,
    status_id         INT           NOT NULL,
    admin_id          INT           NULL,   -- platform-owned cars
    owner_id          INT           NULL,   -- community-owned cars
    brand             VARCHAR(100)  NOT NULL,
    model             VARCHAR(100)  NOT NULL,
    year              INT           NOT NULL
        CONSTRAINT CK_Cars_Year CHECK (year >= 2000 AND year <= 2100),
    transmission_type VARCHAR(20)   NOT NULL
        CONSTRAINT CK_Cars_Transmission CHECK (transmission_type IN ('Manual','Automatic')),
    fuel_type         VARCHAR(20)   NOT NULL
        CONSTRAINT CK_Cars_Fuel CHECK (fuel_type IN ('Petrol','Diesel','Electric','Hybrid')),
    price_per_day     DECIMAL(10,2) NOT NULL
        CONSTRAINT CK_Cars_Price CHECK (price_per_day > 0),
    seating_capacity  INT           NOT NULL
        CONSTRAINT CK_Cars_Seats CHECK (seating_capacity BETWEEN 2 AND 15),
    description       VARCHAR(MAX)  NULL,
    image_url         VARCHAR(255)  NULL,
    listing_status    VARCHAR(20)   NOT NULL DEFAULT 'Approved'
        CONSTRAINT CK_Cars_ListingStatus
            CHECK (listing_status IN ('Pending','Approved','Rejected')),
    rejection_reason  VARCHAR(255)  NULL,
    created_at        DATETIME      NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_Cars_Category FOREIGN KEY (category_id) REFERENCES Car_Categories(category_id),
    CONSTRAINT FK_Cars_Status   FOREIGN KEY (status_id)   REFERENCES Car_Status(status_id),
    CONSTRAINT FK_Cars_Admin    FOREIGN KEY (admin_id)    REFERENCES Admins(admin_id),
    CONSTRAINT FK_Cars_Owner    FOREIGN KEY (owner_id)    REFERENCES Car_Owners(owner_id),
    CONSTRAINT CK_Cars_Ownership CHECK (admin_id IS NOT NULL OR owner_id IS NOT NULL)
);
GO

CREATE TABLE Bookings (
    booking_id      INT           IDENTITY(1,1) PRIMARY KEY,
    customer_id     INT           NOT NULL,
    car_id          INT           NOT NULL,
    driver_id       INT           NULL,                -- NULL = self-drive
    start_date      DATE          NOT NULL,
    end_date        DATE          NOT NULL,
    total_days      AS DATEDIFF(DAY, start_date, end_date),
    base_price      DECIMAL(10,2) NOT NULL,
    extra_charges   DECIMAL(10,2) NOT NULL DEFAULT 0,
    total_amount    DECIMAL(10,2) NOT NULL,
    booking_status  VARCHAR(20)   NOT NULL DEFAULT 'Pending'
        CONSTRAINT CK_Booking_Status
            CHECK (booking_status IN ('Pending','Confirmed','Cancelled','Completed')),
    booking_date    DATETIME      NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_Bookings_Customer FOREIGN KEY (customer_id) REFERENCES Customers(customer_id),
    CONSTRAINT FK_Bookings_Car      FOREIGN KEY (car_id)      REFERENCES Cars(car_id),
    CONSTRAINT FK_Bookings_Driver   FOREIGN KEY (driver_id)   REFERENCES Drivers(driver_id),
    CONSTRAINT CK_Bookings_Dates    CHECK (end_date > start_date)
);
GO

CREATE TABLE Booking_Services (
    booking_service_id    INT           IDENTITY(1,1) PRIMARY KEY,
    booking_id            INT           NOT NULL,
    service_id            INT           NOT NULL,
    service_cost_snapshot DECIMAL(10,2) NOT NULL,
    CONSTRAINT FK_BS_Booking FOREIGN KEY (booking_id) REFERENCES Bookings(booking_id) ON DELETE CASCADE,
    CONSTRAINT FK_BS_Service FOREIGN KEY (service_id) REFERENCES Extra_Services(service_id),
    CONSTRAINT UQ_BS_BookingService UNIQUE (booking_id, service_id)
);
GO

CREATE TABLE Payments (
    payment_id            INT           IDENTITY(1,1) PRIMARY KEY,
    booking_id            INT           NOT NULL UNIQUE,
    payment_method        VARCHAR(50)   NOT NULL
        CONSTRAINT CK_Payment_Method
            CHECK (payment_method IN ('Cash','Card','JazzCash','EasyPaisa','BankTransfer')),
    payment_status        VARCHAR(20)   NOT NULL DEFAULT 'Pending'
        CONSTRAINT CK_Payment_Status
            CHECK (payment_status IN ('Pending','Completed','Refunded','Failed')),
    payment_date          DATETIME      NULL,
    amount_paid           DECIMAL(10,2) NOT NULL
        CONSTRAINT CK_Payment_Amount CHECK (amount_paid >= 0),
    transaction_reference VARCHAR(100)  NULL,
    CONSTRAINT FK_Payments_Booking FOREIGN KEY (booking_id) REFERENCES Bookings(booking_id)
);
GO

CREATE TABLE Receipts (
    receipt_id        INT           IDENTITY(1,1) PRIMARY KEY,
    booking_id        INT           NOT NULL UNIQUE,
    total_amount      DECIMAL(10,2) NOT NULL,
    rental_days       INT           NOT NULL,
    tax_amount        DECIMAL(10,2) NOT NULL DEFAULT 0,
    generated_date    DATETIME      NOT NULL DEFAULT GETDATE(),
    receipt_file_path VARCHAR(255)  NULL,
    CONSTRAINT FK_Receipts_Booking FOREIGN KEY (booking_id) REFERENCES Bookings(booking_id)
);
GO

CREATE TABLE Reviews (
    review_id   INT           IDENTITY(1,1) PRIMARY KEY,
    customer_id INT           NOT NULL,
    car_id      INT           NOT NULL,
    rating      INT           NOT NULL
        CONSTRAINT CK_Reviews_Rating CHECK (rating BETWEEN 1 AND 5),
    review_text VARCHAR(MAX)  NULL,
    review_date DATETIME      NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_Reviews_Customer FOREIGN KEY (customer_id) REFERENCES Customers(customer_id),
    CONSTRAINT FK_Reviews_Car      FOREIGN KEY (car_id)      REFERENCES Cars(car_id),
    CONSTRAINT UQ_Reviews_Once     UNIQUE (customer_id, car_id)
);
GO

-- Owner earnings tracking — created when a booking is Completed
CREATE TABLE Owner_Earnings (
    earning_id     INT           IDENTITY(1,1) PRIMARY KEY,
    owner_id       INT           NOT NULL,
    booking_id     INT           NOT NULL UNIQUE,
    car_id         INT           NOT NULL,
    booking_total  DECIMAL(10,2) NOT NULL,
    commission     DECIMAL(10,2) NOT NULL,
    owner_payout   DECIMAL(10,2) NOT NULL,
    payout_status  VARCHAR(20)   NOT NULL DEFAULT 'Pending'
        CONSTRAINT CK_Earnings_Status
            CHECK (payout_status IN ('Pending','Paid')),
    created_at     DATETIME      NOT NULL DEFAULT GETDATE(),
    paid_at        DATETIME      NULL,
    CONSTRAINT FK_OE_Owner   FOREIGN KEY (owner_id)   REFERENCES Car_Owners(owner_id),
    CONSTRAINT FK_OE_Booking FOREIGN KEY (booking_id) REFERENCES Bookings(booking_id),
    CONSTRAINT FK_OE_Car     FOREIGN KEY (car_id)     REFERENCES Cars(car_id)
);
GO

-- Driver applications (kept from original migration)
CREATE TABLE Driver_Applications (
    application_id    INT           IDENTITY(1,1) PRIMARY KEY,
    full_name         VARCHAR(100)  NOT NULL,
    email             VARCHAR(150)  NOT NULL UNIQUE,
    phone             VARCHAR(20)   NOT NULL,
    cnic              VARCHAR(20)   NOT NULL UNIQUE,
    password_hash     VARCHAR(255)  NOT NULL,
    license_number    VARCHAR(50)   NOT NULL,
    charge_per_day    DECIMAL(10,2) NOT NULL,
    experience_years  INT           NOT NULL DEFAULT 0,
    about_me          VARCHAR(500)  NULL,
    status            VARCHAR(20)   NOT NULL DEFAULT 'Pending'
        CONSTRAINT CK_DriverApp_Status CHECK (status IN ('Pending','Approved','Rejected')),
    rejection_reason  VARCHAR(255)  NULL,
    applied_at        DATETIME      NOT NULL DEFAULT GETDATE(),
    reviewed_at       DATETIME      NULL,
    reviewed_by       INT           NULL,
    driver_id         INT           NULL,
    CONSTRAINT FK_DriverApp_Admin  FOREIGN KEY (reviewed_by) REFERENCES Admins(admin_id),
    CONSTRAINT FK_DriverApp_Driver FOREIGN KEY (driver_id)   REFERENCES Drivers(driver_id)
);
GO

CREATE TABLE Driver_Ratings (
    rating_id   INT           IDENTITY(1,1) PRIMARY KEY,
    driver_id   INT           NOT NULL,
    booking_id  INT           NOT NULL UNIQUE,
    customer_id INT           NOT NULL,
    rating      INT           NOT NULL CONSTRAINT CK_DriverRating CHECK (rating BETWEEN 1 AND 5),
    comment     VARCHAR(500)  NULL,
    rated_at    DATETIME      NOT NULL DEFAULT GETDATE(),
    CONSTRAINT FK_DR_Driver   FOREIGN KEY (driver_id)   REFERENCES Drivers(driver_id),
    CONSTRAINT FK_DR_Booking  FOREIGN KEY (booking_id)  REFERENCES Bookings(booking_id),
    CONSTRAINT FK_DR_Customer FOREIGN KEY (customer_id) REFERENCES Customers(customer_id)
);
GO

-- ============================================================
--  SECTION 2 - INDEXES
-- ============================================================
CREATE INDEX IX_Cars_Status        ON Cars(status_id);
CREATE INDEX IX_Cars_Category      ON Cars(category_id);
CREATE INDEX IX_Cars_Listing       ON Cars(listing_status);
CREATE INDEX IX_Cars_Owner         ON Cars(owner_id);
CREATE INDEX IX_Bookings_Customer  ON Bookings(customer_id);
CREATE INDEX IX_Bookings_Car       ON Bookings(car_id);
CREATE INDEX IX_Bookings_Status    ON Bookings(booking_status);
CREATE INDEX IX_Bookings_Dates     ON Bookings(start_date, end_date);
CREATE INDEX IX_Payments_Status    ON Payments(payment_status);
CREATE INDEX IX_Reviews_Car        ON Reviews(car_id);
CREATE INDEX IX_Earnings_Owner     ON Owner_Earnings(owner_id);
GO


-- ============================================================
--  SECTION 3 - STORED PROCEDURES
-- ============================================================

-- ----- Booking creation -----
CREATE OR ALTER PROCEDURE sp_CreateBooking
    @customer_id  INT,
    @car_id       INT,
    @driver_id    INT = NULL,
    @start_date   DATE,
    @end_date     DATE,
    @service_ids  VARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. Validate dates
        IF @end_date <= @start_date
            THROW 50001, 'End date must be after start date.', 1;
        IF @start_date < CAST(GETDATE() AS DATE)
            THROW 50006, 'Start date cannot be in the past.', 1;

        -- 2. Car must exist, be Approved listing, and currently Available
        IF NOT EXISTS (
            SELECT 1 FROM Cars c
            JOIN Car_Status cs ON c.status_id = cs.status_id
            WHERE c.car_id = @car_id
              AND c.listing_status = 'Approved'
              AND cs.status_name IN ('Available','Booked')
        )
            THROW 50002, 'Car is not available for booking.', 1;

        -- 3. No overlapping active bookings for the same car
        IF EXISTS (
            SELECT 1 FROM Bookings
            WHERE car_id = @car_id
              AND booking_status IN ('Confirmed','Pending')
              AND NOT (@end_date <= start_date OR @start_date >= end_date)
        )
            THROW 50003, 'Car is already booked for the selected dates.', 1;

        -- 4. Calculate base price
        DECLARE @price_per_day DECIMAL(10,2),
                @total_days    INT,
                @base_price    DECIMAL(10,2),
                @extra_charges DECIMAL(10,2) = 0,
                @total_amount  DECIMAL(10,2);

        SELECT @price_per_day = price_per_day FROM Cars WHERE car_id = @car_id;
        SET @total_days = DATEDIFF(DAY, @start_date, @end_date);
        SET @base_price = @price_per_day * @total_days;

        -- 5. Driver charge (if any)
        IF @driver_id IS NOT NULL
        BEGIN
            DECLARE @driver_charge DECIMAL(10,2) = 0;
            SELECT @driver_charge = charge_per_day * @total_days
            FROM Drivers WHERE driver_id = @driver_id;
            SET @extra_charges = @extra_charges + ISNULL(@driver_charge, 0);
            UPDATE Drivers SET availability_status = 'On Trip' WHERE driver_id = @driver_id;
        END

        -- 6. Extra services using STRING_SPLIT (no substring collisions)
        IF @service_ids IS NOT NULL AND LEN(@service_ids) > 0
        BEGIN
            DECLARE @services_total DECIMAL(10,2) = 0;
            SELECT @services_total = ISNULL(SUM(
                CASE WHEN es.service_cost_type = 'PerDay'
                     THEN es.service_cost * @total_days
                     ELSE es.service_cost
                END), 0)
            FROM Extra_Services es
            JOIN STRING_SPLIT(@service_ids, ',') s
              ON TRY_CAST(LTRIM(RTRIM(s.value)) AS INT) = es.service_id;
            SET @extra_charges = @extra_charges + @services_total;
        END

        SET @total_amount = @base_price + @extra_charges;

        -- 7. Loyalty discount (student >= 2 years registered & > 3 prior completed rentals)
        DECLARE @is_student BIT, @reg_date DATE, @prev_rentals INT;
        SELECT @is_student = c.student_status, @reg_date = u.registration_date
        FROM Customers c JOIN Users u ON c.user_id = u.user_id WHERE c.customer_id = @customer_id;
        SELECT @prev_rentals = COUNT(*) FROM Bookings
            WHERE customer_id = @customer_id AND booking_status = 'Completed';
        IF (@is_student = 1 AND DATEDIFF(YEAR, @reg_date, GETDATE()) >= 2 AND @prev_rentals > 3)
            SET @total_amount = @total_amount * 0.9;

        -- 8. Insert booking
        DECLARE @new_booking_id INT;
        INSERT INTO Bookings
            (customer_id, car_id, driver_id, start_date, end_date,
             base_price, extra_charges, total_amount, booking_status)
        VALUES
            (@customer_id, @car_id, @driver_id, @start_date, @end_date,
             @base_price, @extra_charges, @total_amount, 'Confirmed');
        SET @new_booking_id = SCOPE_IDENTITY();

        -- 9. Link services with cost snapshot
        IF @service_ids IS NOT NULL AND LEN(@service_ids) > 0
        BEGIN
            INSERT INTO Booking_Services (booking_id, service_id, service_cost_snapshot)
            SELECT @new_booking_id, es.service_id, es.service_cost
            FROM Extra_Services es
            JOIN STRING_SPLIT(@service_ids, ',') s
              ON TRY_CAST(LTRIM(RTRIM(s.value)) AS INT) = es.service_id;
        END

        -- 10. Mark car Booked (no cloning!)
        UPDATE Cars
        SET status_id = (SELECT status_id FROM Car_Status WHERE status_name = 'Booked')
        WHERE car_id = @car_id;

        -- 11. Pending payment record
        INSERT INTO Payments (booking_id, payment_method, payment_status, amount_paid)
        VALUES (@new_booking_id, 'Cash', 'Pending', @total_amount);

        COMMIT TRANSACTION;

        SELECT @new_booking_id AS booking_id, @total_amount AS total_amount;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO


-- ----- Complete a booking (return car, generate receipt, payout owner) -----
CREATE OR ALTER PROCEDURE sp_CompleteBooking
    @booking_id     INT,
    @payment_method VARCHAR(50),
    @amount_paid    DECIMAL(10,2)
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        IF NOT EXISTS (
            SELECT 1 FROM Bookings
            WHERE booking_id = @booking_id AND booking_status = 'Confirmed'
        )
            THROW 50004, 'Booking not found or not in Confirmed state.', 1;

        DECLARE @car_id INT, @total DECIMAL(10,2), @days INT,
                @tax_rate DECIMAL(5,4) = 0.05, @tax_amount DECIMAL(10,2),
                @driver_id INT;

        SELECT @car_id    = car_id,
               @total     = total_amount,
               @days      = DATEDIFF(DAY, start_date, end_date),
               @driver_id = driver_id
        FROM Bookings WHERE booking_id = @booking_id;

        SET @tax_amount = @total * @tax_rate;

        UPDATE Bookings  SET booking_status = 'Completed' WHERE booking_id = @booking_id;
        UPDATE Payments  SET payment_method = @payment_method,
                              payment_status = 'Completed',
                              payment_date   = GETDATE(),
                              amount_paid    = @amount_paid,
                              transaction_reference = CONVERT(VARCHAR(50), NEWID())
                          WHERE booking_id = @booking_id;
        UPDATE Cars      SET status_id = (SELECT status_id FROM Car_Status WHERE status_name = 'Available')
                          WHERE car_id = @car_id;
        IF @driver_id IS NOT NULL
            UPDATE Drivers SET availability_status = 'Available' WHERE driver_id = @driver_id;

        -- Generate receipt
        IF NOT EXISTS (SELECT 1 FROM Receipts WHERE booking_id = @booking_id)
        BEGIN
            INSERT INTO Receipts (booking_id, total_amount, rental_days, tax_amount)
            VALUES (@booking_id, @total + @tax_amount, @days, @tax_amount);
        END

        -- Owner payout if community-owned car
        DECLARE @owner_id INT, @commission_rate DECIMAL(5,2);
        SELECT @owner_id        = c.owner_id,
               @commission_rate = co.commission_rate
        FROM Cars c
        LEFT JOIN Car_Owners co ON c.owner_id = co.owner_id
        WHERE c.car_id = @car_id;

        IF @owner_id IS NOT NULL
        BEGIN
            DECLARE @commission DECIMAL(10,2) = @total * (@commission_rate / 100.0);
            DECLARE @payout     DECIMAL(10,2) = @total - @commission;

            IF NOT EXISTS (SELECT 1 FROM Owner_Earnings WHERE booking_id = @booking_id)
            BEGIN
                INSERT INTO Owner_Earnings
                    (owner_id, booking_id, car_id, booking_total, commission, owner_payout)
                VALUES
                    (@owner_id, @booking_id, @car_id, @total, @commission, @payout);

                UPDATE Car_Owners
                SET total_earnings = total_earnings + @payout
                WHERE owner_id = @owner_id;
            END
        END

        COMMIT TRANSACTION;
        SELECT 'Booking completed successfully.' AS message,
               @total + @tax_amount AS final_total;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO


-- ----- Cancel booking -----
CREATE OR ALTER PROCEDURE sp_CancelBooking
    @booking_id INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS (
            SELECT 1 FROM Bookings
            WHERE booking_id = @booking_id AND booking_status IN ('Pending','Confirmed')
        )
            THROW 50005, 'Booking cannot be cancelled.', 1;

        DECLARE @car_id INT, @driver_id INT;
        SELECT @car_id = car_id, @driver_id = driver_id
        FROM Bookings WHERE booking_id = @booking_id;

        UPDATE Bookings SET booking_status = 'Cancelled' WHERE booking_id = @booking_id;
        UPDATE Payments SET payment_status = 'Refunded'
            WHERE booking_id = @booking_id AND payment_status = 'Completed';
        UPDATE Cars SET status_id = (SELECT status_id FROM Car_Status WHERE status_name = 'Available')
            WHERE car_id = @car_id;
        IF @driver_id IS NOT NULL
            UPDATE Drivers SET availability_status = 'Available' WHERE driver_id = @driver_id;

        COMMIT TRANSACTION;
        SELECT 'Booking cancelled successfully.' AS message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO


-- ----- Search cars -----
CREATE OR ALTER PROCEDURE sp_SearchAvailableCars
    @start_date   DATE = NULL,
    @end_date     DATE = NULL,
    @category_id  INT = NULL,
    @transmission VARCHAR(20) = NULL,
    @fuel_type    VARCHAR(20) = NULL,
    @min_price    DECIMAL(10,2) = NULL,
    @max_price    DECIMAL(10,2) = NULL,
    @min_seats    INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT
        c.car_id, c.brand, c.model, c.year,
        cc.category_name,
        c.transmission_type, c.fuel_type,
        c.price_per_day, c.seating_capacity,
        c.image_url, c.description,
        ISNULL(c.owner_id, 0) AS owner_id,
        CASE WHEN c.owner_id IS NULL THEN 'Platform' ELSE 'Community' END AS source,
        ISNULL(AVG(CAST(r.rating AS FLOAT)), 0) AS avg_rating,
        COUNT(r.review_id)                      AS total_reviews,
        CASE
            WHEN cs.status_name <> 'Available' THEN 0
            WHEN @start_date IS NULL OR @end_date IS NULL THEN 1
            WHEN EXISTS (
                SELECT 1 FROM Bookings b
                WHERE b.car_id = c.car_id
                  AND b.booking_status IN ('Confirmed','Pending')
                  AND NOT (@end_date <= b.start_date OR @start_date >= b.end_date)
            ) THEN 0
            ELSE 1
        END AS is_available
    FROM Cars c
    JOIN Car_Categories cc ON c.category_id = cc.category_id
    JOIN Car_Status     cs ON c.status_id   = cs.status_id
    LEFT JOIN Reviews   r  ON c.car_id      = r.car_id
    WHERE c.listing_status = 'Approved'
      AND cs.status_name IN ('Available','Booked')
      AND (@category_id  IS NULL OR c.category_id       = @category_id)
      AND (@transmission IS NULL OR c.transmission_type = @transmission)
      AND (@fuel_type    IS NULL OR c.fuel_type         = @fuel_type)
      AND (@min_price    IS NULL OR c.price_per_day    >= @min_price)
      AND (@max_price    IS NULL OR c.price_per_day    <= @max_price)
      AND (@min_seats    IS NULL OR c.seating_capacity >= @min_seats)
    GROUP BY
        c.car_id, c.brand, c.model, c.year, cc.category_name,
        c.transmission_type, c.fuel_type, c.price_per_day,
        c.seating_capacity, c.image_url, c.description, c.owner_id, cs.status_name
    ORDER BY avg_rating DESC, c.price_per_day ASC;
END;
GO


-- ----- Revenue report (field names match frontend) -----
CREATE OR ALTER PROCEDURE sp_RevenueReport
    @from_date DATE = NULL,
    @to_date   DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET @from_date = ISNULL(@from_date, '2000-01-01');
    SET @to_date   = ISNULL(@to_date,   CAST(GETDATE() AS DATE));

    SELECT
        COUNT(b.booking_id)                          AS total_bookings,
        ISNULL(SUM(b.base_price), 0)                 AS gross_revenue,
        ISNULL(SUM(b.extra_charges), 0)              AS extras_revenue,
        ISNULL(SUM(b.total_amount), 0)               AS net_revenue,
        ISNULL(SUM(r.tax_amount), 0)                 AS total_tax,
        ISNULL(SUM(b.total_amount + ISNULL(r.tax_amount,0)), 0) AS net_revenue_with_tax,
        ISNULL(AVG(b.total_amount), 0)               AS avg_booking_value,
        ISNULL(SUM(DATEDIFF(DAY, b.start_date, b.end_date)), 0) AS total_rental_days
    FROM Bookings b
    LEFT JOIN Receipts r ON b.booking_id = r.booking_id
    WHERE b.booking_status = 'Completed'
      AND CAST(b.booking_date AS DATE) BETWEEN @from_date AND @to_date;

    SELECT
        cc.category_name,
        COUNT(b.booking_id)            AS bookings,
        ISNULL(SUM(b.total_amount), 0) AS revenue
    FROM Bookings b
    JOIN Cars c            ON b.car_id      = c.car_id
    JOIN Car_Categories cc ON c.category_id = cc.category_id
    WHERE b.booking_status = 'Completed'
      AND CAST(b.booking_date AS DATE) BETWEEN @from_date AND @to_date
    GROUP BY cc.category_name
    ORDER BY revenue DESC;
END;
GO


-- ----- Approve / reject driver applications -----
CREATE OR ALTER PROCEDURE sp_ApproveDriverApplication
    @application_id INT,
    @admin_id       INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF NOT EXISTS (SELECT 1 FROM Driver_Applications
                       WHERE application_id = @application_id AND status = 'Pending')
            THROW 50010, 'Application not found or already processed.', 1;

        DECLARE @full_name VARCHAR(100), @email VARCHAR(150), @phone VARCHAR(20),
                @cnic VARCHAR(20), @password_hash VARCHAR(255),
                @license_number VARCHAR(50), @charge_per_day DECIMAL(10,2),
                @new_user_id INT, @new_driver_id INT;

        SELECT @full_name = full_name, @email = email, @phone = phone,
               @cnic = cnic, @password_hash = password_hash,
               @license_number = license_number, @charge_per_day = charge_per_day
        FROM Driver_Applications WHERE application_id = @application_id;

        INSERT INTO Users (name, email, phone, cnic, password_hash, role)
        VALUES (@full_name, @email, @phone, @cnic, @password_hash, 'Driver');
        SET @new_user_id = SCOPE_IDENTITY();

        INSERT INTO Drivers (user_id, name, phone, license_number, charge_per_day, availability_status)
        VALUES (@new_user_id, @full_name, @phone, @license_number, @charge_per_day, 'Available');
        SET @new_driver_id = SCOPE_IDENTITY();

        UPDATE Driver_Applications
        SET status='Approved', reviewed_at=GETDATE(),
            reviewed_by=@admin_id, driver_id=@new_driver_id
        WHERE application_id = @application_id;

        COMMIT TRANSACTION;
        SELECT @new_driver_id AS driver_id, @new_user_id AS user_id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

CREATE OR ALTER PROCEDURE sp_RejectDriverApplication
    @application_id INT,
    @admin_id       INT,
    @reason         VARCHAR(255) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE Driver_Applications
    SET status='Rejected', reviewed_at=GETDATE(),
        reviewed_by=@admin_id, rejection_reason=@reason
    WHERE application_id = @application_id AND status = 'Pending';
    IF @@ROWCOUNT = 0
        THROW 50011, 'Application not found or already processed.', 1;
END;
GO


-- ============================================================
--  SECTION 4 - TRIGGERS
-- ============================================================

CREATE OR ALTER TRIGGER trg_PreventDoubleBooking
ON Bookings AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (
        SELECT 1
        FROM inserted i
        JOIN Bookings b ON b.car_id = i.car_id
            AND b.booking_id <> i.booking_id
            AND b.booking_status IN ('Confirmed','Pending')
            AND NOT (i.end_date <= b.start_date OR i.start_date >= b.end_date)
        WHERE i.booking_status IN ('Confirmed','Pending')
    )
    BEGIN
        RAISERROR('Double booking detected for this car and date range.', 16, 1);
        ROLLBACK TRANSACTION;
    END
END;
GO


-- ============================================================
--  SECTION 5 - VIEWS
-- ============================================================

CREATE OR ALTER VIEW vw_BookingDetails AS
SELECT
    b.booking_id,
    b.customer_id,
    cu.user_id           AS customer_user_id,
    u.name               AS customer_name,
    u.email              AS customer_email,
    u.phone              AS customer_phone,
    c.car_id,
    c.brand + ' ' + c.model + ' (' + CAST(c.year AS VARCHAR) + ')' AS car_name,
    c.brand, c.model, c.year, c.image_url,
    cc.category_name,
    d.driver_id,
    d.name              AS driver_name,
    b.start_date, b.end_date, b.total_days,
    b.base_price, b.extra_charges, b.total_amount,
    b.booking_status, b.booking_date,
    p.payment_method, p.payment_status, p.amount_paid
FROM Bookings b
JOIN Customers cu       ON b.customer_id = cu.customer_id
JOIN Users u            ON cu.user_id    = u.user_id
JOIN Cars c             ON b.car_id      = c.car_id
JOIN Car_Categories cc  ON c.category_id = cc.category_id
LEFT JOIN Drivers d     ON b.driver_id   = d.driver_id
LEFT JOIN Payments p    ON b.booking_id  = p.booking_id;
GO


CREATE OR ALTER VIEW vw_DriverDashboard AS
SELECT
    d.driver_id, d.user_id,
    u.name, u.email, u.phone,
    d.license_number, d.charge_per_day, d.availability_status,
    ISNULL(AVG(CAST(dr.rating AS FLOAT)), 0) AS avg_rating,
    COUNT(DISTINCT dr.rating_id)             AS total_ratings,
    COUNT(DISTINCT b.booking_id)             AS total_trips,
    ISNULL(SUM(CASE WHEN b.booking_status='Completed' THEN b.total_amount * 0.2 ELSE 0 END), 0) AS total_earnings
FROM Drivers d
JOIN Users u              ON d.user_id   = u.user_id
LEFT JOIN Driver_Ratings dr ON d.driver_id = dr.driver_id
LEFT JOIN Bookings b      ON d.driver_id = b.driver_id
GROUP BY d.driver_id, d.user_id, u.name, u.email, u.phone,
         d.license_number, d.charge_per_day, d.availability_status;
GO


CREATE OR ALTER VIEW vw_OwnerDashboard AS
SELECT
    co.owner_id, co.user_id,
    u.name, u.email, u.phone,
    co.commission_rate, co.total_earnings, co.is_verified,
    (SELECT COUNT(*) FROM Cars c WHERE c.owner_id = co.owner_id) AS total_cars,
    (SELECT COUNT(*) FROM Cars c WHERE c.owner_id = co.owner_id AND c.listing_status = 'Approved') AS approved_cars,
    (SELECT COUNT(*) FROM Cars c WHERE c.owner_id = co.owner_id AND c.listing_status = 'Pending') AS pending_cars,
    (SELECT COUNT(*) FROM Bookings b
        JOIN Cars c ON b.car_id = c.car_id
        WHERE c.owner_id = co.owner_id) AS total_bookings,
    (SELECT COUNT(*) FROM Bookings b
        JOIN Cars c ON b.car_id = c.car_id
        WHERE c.owner_id = co.owner_id AND b.booking_status = 'Completed') AS completed_bookings
FROM Car_Owners co
JOIN Users u ON co.user_id = u.user_id;
GO


-- ============================================================
--  SECTION 6 - SEED DATA
-- ============================================================

INSERT INTO Car_Status (status_name) VALUES
    ('Available'), ('Booked'), ('Under Maintenance'), ('Reserved');

INSERT INTO Car_Categories (category_name) VALUES
    ('Sedan'), ('SUV'), ('Hatchback'), ('Van'), ('Luxury'), ('Pickup Truck');

INSERT INTO Extra_Services (service_name, service_cost_type, service_cost) VALUES
    ('GPS Navigation', 'PerDay', 200.00),
    ('Child Seat',     'Fixed',  500.00),
    ('Insurance',      'PerDay', 300.00),
    ('Extra Mileage',  'PerDay', 150.00);

-- Admin (login: admin@carmatrix.com / Admin@123)  hash is real bcrypt
INSERT INTO Users (name, email, phone, cnic, password_hash, role)
VALUES ('System Admin', 'admin@carmatrix.com', '03000000000', '00000-0000000-0',
        '$2b$10$vIjzyBj2yfPrqZJc.plvLul.LamKqAN6HkwH5.kHCLTcJUkX7jwjm', 'Admin');

INSERT INTO Admins (user_id, admin_level)
SELECT user_id, 'SuperAdmin' FROM Users WHERE email = 'admin@carmatrix.com';

-- Sample customer (login: ali@example.com / Customer@123)
INSERT INTO Users (name, email, phone, cnic, password_hash, role)
VALUES ('Ali Hassan', 'ali@example.com', '03009876543', '35202-7654321-2',
        '$2b$10$CVPeHuSeZKzaoGQpRtymTunyQobZtsiThDDSgy97zyXkMwnmRX0Fi', 'Customer');

INSERT INTO Customers (user_id, driving_license_number, student_status)
SELECT user_id, 'LHR-2021-12345', 1 FROM Users WHERE email = 'ali@example.com';

-- Sample driver (no Users link; admin can wire one later)
INSERT INTO Drivers (name, phone, license_number, charge_per_day)
VALUES ('Usman Tariq', '03331234567', 'LHR-D-9876', 800.00);

DECLARE @admin_id INT = (SELECT TOP 1 admin_id FROM Admins ORDER BY admin_id);

-- Sample fleet (platform-owned)
INSERT INTO Cars (category_id, status_id, admin_id, brand, model, year,
                  transmission_type, fuel_type, price_per_day, seating_capacity,
                  description, image_url, listing_status)
VALUES
    (1, 1, @admin_id, 'Toyota',   'Corolla',  2022, 'Automatic', 'Petrol',  3500.00, 5,
     'Reliable daily commuter.',
     'https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?auto=format&fit=crop&q=80&w=1000', 'Approved'),
    (2, 1, @admin_id, 'Honda',    'CR-V',     2023, 'Automatic', 'Petrol',  6000.00, 7,
     'Spacious SUV perfect for family trips.',
     'https://images.unsplash.com/photo-1568844293986-8d0400bd4745?auto=format&fit=crop&q=80&w=1000', 'Approved'),
    (3, 1, @admin_id, 'Suzuki',   'Alto',     2021, 'Manual',    'Petrol',  2000.00, 5,
     'Compact and economical city car.',
     'https://images.unsplash.com/photo-1590362891991-f776e747a588?auto=format&fit=crop&q=80&w=1000', 'Approved'),
    (5, 1, @admin_id, 'Mercedes', 'E-Class',  2023, 'Automatic', 'Petrol', 15000.00, 5,
     'Sophisticated executive sedan.',
     'https://images.unsplash.com/photo-1583121274602-3e2820c69e88?auto=format&fit=crop&q=80&w=1000', 'Approved'),
    (2, 1, @admin_id, 'Toyota',   'Fortuner', 2022, 'Automatic', 'Diesel',  8000.00, 7,
     'Powerful diesel SUV.',
     'https://images.unsplash.com/photo-1594568284297-7c64464062b1?auto=format&fit=crop&q=80&w=1000', 'Approved'),
    (1, 1, @admin_id, 'Honda',    'Civic',    2022, 'Automatic', 'Petrol',  8500.00, 5,
     'Sporty and reliable sedan.',
     'https://images.unsplash.com/photo-1594070319944-7c0cbebb6f58?auto=format&fit=crop&q=80&w=1000', 'Approved'),
    (5, 1, @admin_id, 'Audi',     'A6',       2022, 'Automatic', 'Petrol', 38000.00, 5,
     'Luxury at its finest.',
     'https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?auto=format&fit=crop&q=80&w=1000', 'Approved'),
    (2, 3, @admin_id, 'Toyota',   'Land Cruiser', 2020, 'Automatic', 'Diesel', 35000.00, 7,
     'Off-road beast (currently being serviced).',
     'https://images.unsplash.com/photo-1594568284297-7c64464062b1?auto=format&fit=crop&q=80&w=1000', 'Approved');
GO

PRINT '==================================================================';
PRINT '  CarMatrix database created successfully.';
PRINT '  Admin login   : admin@carmatrix.com / Admin@123';
PRINT '  Customer demo : ali@example.com     / Customer@123';
PRINT '==================================================================';
GO
