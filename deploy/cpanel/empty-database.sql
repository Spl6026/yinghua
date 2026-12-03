-- Source SHA256: cbde26ec53fda13a68db5602f9b771bc7c04330d6277a0313e157c5a458e91f6
-- Import only into an empty MariaDB database.

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*M!100616 SET @OLD_NOTE_VERBOSITY=@@NOTE_VERBOSITY, NOTE_VERBOSITY=0 */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `admin_role_permissions` (
  `admin_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `permission_id` int(10) unsigned NOT NULL,
  `allowed` tinyint(1) NOT NULL DEFAULT 0,
  `updated_by` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`admin_id`,`permission_id`),
  KEY `permission_id` (`permission_id`),
  KEY `updated_by` (`updated_by`),
  CONSTRAINT `1` FOREIGN KEY (`admin_id`) REFERENCES `admin_users` (`id`),
  CONSTRAINT `2` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`),
  CONSTRAINT `3` FOREIGN KEY (`updated_by`) REFERENCES `admin_users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_uca1400_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_AUTO_CREATE_USER,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=CURRENT_USER*/ /*!50003 TRIGGER IF NOT EXISTS protect_root_matrix_insert BEFORE INSERT ON admin_role_permissions FOR EACH ROW
BEGIN
    IF EXISTS (SELECT 1 FROM admin_users WHERE id=NEW.admin_id AND is_root=1) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Root permissions are fixed';
    END IF;
END 
*/;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_uca1400_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_AUTO_CREATE_USER,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=CURRENT_USER*/ /*!50003 TRIGGER IF NOT EXISTS protect_root_matrix_update BEFORE UPDATE ON admin_role_permissions FOR EACH ROW
BEGIN
    IF EXISTS (SELECT 1 FROM admin_users WHERE id=NEW.admin_id AND is_root=1) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Root permissions are fixed';
    END IF;
END 
*/;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `admin_users` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `account` varchar(60) NOT NULL,
  `email` varchar(254) NOT NULL,
  `display_name` varchar(80) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role_id` varchar(40) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `status` enum('active','disabled') NOT NULL DEFAULT 'active',
  `is_root` tinyint(1) NOT NULL DEFAULT 0,
  `must_change_password` tinyint(1) NOT NULL DEFAULT 0,
  `version` int(10) unsigned NOT NULL DEFAULT 1,
  `permissions_version` int(10) unsigned NOT NULL DEFAULT 1,
  `last_login_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `deleted_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `account` (`account`),
  UNIQUE KEY `email` (`email`),
  KEY `role_id` (`role_id`),
  KEY `active_listing` (`deleted_at`,`status`,`created_at`,`id`),
  CONSTRAINT `1` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`),
  CONSTRAINT `root_identity` CHECK (`account` = 'admin' and `is_root` = 1 and `role_id` = 'root' and `status` = 'active' and `deleted_at` is null and `must_change_password` = 0 or `account` <> 'admin' and `is_root` = 0 and `role_id` <> 'root')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_uca1400_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_AUTO_CREATE_USER,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=CURRENT_USER*/ /*!50003 TRIGGER protect_admin_update BEFORE UPDATE ON admin_users FOR EACH ROW
BEGIN
    IF BINARY OLD.id <> BINARY NEW.id OR OLD.is_root <> NEW.is_root OR (OLD.is_root=1 AND BINARY OLD.account <> BINARY NEW.account) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Fixed admin identity is immutable';
    END IF;
    IF OLD.is_root=1 AND (NOT (BINARY OLD.email <=> BINARY NEW.email) OR BINARY OLD.display_name <> BINARY NEW.display_name OR BINARY OLD.role_id <> BINARY NEW.role_id OR BINARY OLD.status <> BINARY NEW.status OR NOT (OLD.deleted_at <=> NEW.deleted_at) OR OLD.version <> NEW.version OR OLD.permissions_version <> NEW.permissions_version OR NEW.must_change_password<>0) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Root admin is protected';
    END IF;
END 
*/;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_uca1400_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_AUTO_CREATE_USER,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=CURRENT_USER*/ /*!50003 TRIGGER IF NOT EXISTS protect_admin_delete BEFORE DELETE ON admin_users FOR EACH ROW
BEGIN
    IF OLD.is_root=1 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Root admin cannot be deleted';
    END IF;
END 
*/;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `attraction_aliases` (
  `path` varchar(255) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `attraction_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  PRIMARY KEY (`path`),
  KEY `fk_alias_attraction` (`attraction_id`),
  CONSTRAINT `fk_alias_attraction` FOREIGN KEY (`attraction_id`) REFERENCES `attractions` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `attractions` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `slug` varchar(120) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `prototype_id` smallint(5) unsigned DEFAULT NULL,
  `name` varchar(120) NOT NULL,
  `category` enum('景點','美食','在地店家') NOT NULL,
  `district` varchar(40) NOT NULL DEFAULT '',
  `type_label` varchar(80) NOT NULL DEFAULT '',
  `summary` varchar(500) NOT NULL,
  `description` text NOT NULL,
  `hours` varchar(500) NOT NULL DEFAULT '',
  `address` varchar(255) NOT NULL DEFAULT '',
  `phone` varchar(80) NOT NULL DEFAULT '',
  `latitude` decimal(10,7) DEFAULT NULL,
  `longitude` decimal(10,7) DEFAULT NULL,
  `transport` varchar(2000) NOT NULL DEFAULT '',
  `website_url` varchar(2000) NOT NULL DEFAULT '',
  `map_url` varchar(2000) NOT NULL DEFAULT '',
  `google_place_id` varchar(255) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `media_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `external_image_url` varchar(2000) NOT NULL DEFAULT '',
  `external_image_alt` varchar(255) NOT NULL DEFAULT '',
  `featured` tinyint(1) NOT NULL DEFAULT 0,
  `is_museum` tinyint(1) NOT NULL DEFAULT 0,
  `status` enum('draft','published','archived') NOT NULL DEFAULT 'draft',
  `publish_at` datetime NOT NULL,
  `seo_title` varchar(160) NOT NULL DEFAULT '',
  `seo_description` varchar(500) NOT NULL DEFAULT '',
  `version` int(10) unsigned NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `deleted_at` datetime DEFAULT NULL,
  `image_alt` varchar(255) DEFAULT NULL,
  `image_source` varchar(255) DEFAULT NULL,
  `image_license` varchar(255) DEFAULT NULL,
  `recommendation_label` varchar(80) NOT NULL DEFAULT '',
  `opening_hours` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`opening_hours`)),
  `created_by` char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `updated_by` char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`),
  UNIQUE KEY `prototype_id` (`prototype_id`),
  KEY `fk_attraction_media` (`media_id`),
  KEY `attraction_public` (`deleted_at`,`status`,`publish_at`,`id`),
  KEY `attraction_admin` (`deleted_at`,`updated_at`,`id`),
  KEY `fk_attraction_created_by` (`created_by`),
  KEY `fk_attraction_updated_by` (`updated_by`),
  CONSTRAINT `fk_attraction_created_by` FOREIGN KEY (`created_by`) REFERENCES `admin_users` (`id`),
  CONSTRAINT `fk_attraction_media` FOREIGN KEY (`media_id`) REFERENCES `media_assets` (`id`),
  CONSTRAINT `fk_attraction_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `admin_users` (`id`),
  CONSTRAINT `chk_attraction_coordinates` CHECK (`latitude` is null and `longitude` is null or `latitude` is not null and `longitude` is not null and `latitude` between -90 and 90 and `longitude` between -180 and 180),
  CONSTRAINT `chk_attraction_district` CHECK (`district` in ('','北區','東區','香山區'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `audit_logs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `actor_admin_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `action` varchar(40) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `resource_type` varchar(40) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `resource_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `before_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`before_json`)),
  `after_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`after_json`)),
  `request_id` char(32) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `ip_hash` char(64) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `actor_admin_id` (`actor_admin_id`),
  KEY `resource_history` (`resource_type`,`resource_id`,`created_at`,`id`),
  CONSTRAINT `1` FOREIGN KEY (`actor_admin_id`) REFERENCES `admin_users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_uca1400_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_AUTO_CREATE_USER,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=CURRENT_USER*/ /*!50003 TRIGGER IF NOT EXISTS audit_append_only_update BEFORE UPDATE ON audit_logs FOR EACH ROW
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Audit records are append-only' 
*/;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_uca1400_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_AUTO_CREATE_USER,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=CURRENT_USER*/ /*!50003 TRIGGER IF NOT EXISTS audit_append_only_delete BEFORE DELETE ON audit_logs FOR EACH ROW
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Audit records are append-only' 
*/;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `auth_events` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `member_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `admin_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `event_type` varchar(40) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `outcome` enum('success','failure') NOT NULL,
  `reason_code` varchar(60) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `account_hash` char(64) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `ip_hash` char(64) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `user_agent_hash` char(64) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `request_id` char(32) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `member_id` (`member_id`),
  KEY `admin_id` (`admin_id`),
  KEY `account_events` (`account_hash`,`created_at`,`id`),
  KEY `time_cleanup` (`created_at`),
  CONSTRAINT `1` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`),
  CONSTRAINT `2` FOREIGN KEY (`admin_id`) REFERENCES `admin_users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `auth_rate_limits` (
  `scope` varchar(60) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `bucket_key` char(64) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `window_start` bigint(20) unsigned NOT NULL,
  `attempt_count` int(10) unsigned NOT NULL DEFAULT 1,
  `locked_until` datetime DEFAULT NULL,
  `expires_at` datetime NOT NULL,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`scope`,`bucket_key`,`window_start`),
  KEY `expiry_cleanup` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `captcha_challenges` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `token_hash` char(64) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `purpose` enum('register') NOT NULL,
  `mode` enum('image','email') NOT NULL,
  `answer_hmac` char(64) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `session_binding_hash` char(64) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `recipient_hash` char(64) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `attempt_count` int(10) unsigned NOT NULL DEFAULT 0,
  `max_attempts` int(10) unsigned NOT NULL,
  `expires_at` datetime NOT NULL,
  `used_at` datetime DEFAULT NULL,
  `revoked_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `token_hash` (`token_hash`),
  KEY `binding_challenge` (`session_binding_hash`,`purpose`,`revoked_at`),
  KEY `expiry_cleanup` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `content_publications` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `generation` char(64) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `status` enum('pending','succeeded','failed') NOT NULL,
  `error_code` varchar(80) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `completed_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `content_seo` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `resource_type` enum('page','attraction','film','news','offer') NOT NULL,
  `resource_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `path_pattern` varchar(180) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `seo_title` varchar(160) DEFAULT NULL,
  `seo_description` varchar(500) DEFAULT NULL,
  `seo_keywords` varchar(1000) DEFAULT NULL,
  `canonical_path` varchar(180) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `robots` enum('index,follow','noindex,follow','noindex,nofollow') DEFAULT NULL,
  `og_image_media_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `og_image_url` varchar(2000) DEFAULT NULL,
  `updated_by` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `seo_resource` (`resource_type`,`resource_id`),
  UNIQUE KEY `seo_path` (`path_pattern`),
  KEY `fk_seo_image` (`og_image_media_id`),
  KEY `fk_seo_editor` (`updated_by`),
  CONSTRAINT `fk_seo_editor` FOREIGN KEY (`updated_by`) REFERENCES `admin_users` (`id`),
  CONSTRAINT `fk_seo_image` FOREIGN KEY (`og_image_media_id`) REFERENCES `media_assets` (`id`),
  CONSTRAINT `seo_target` CHECK (`resource_type` = 'page' and `resource_id` is null and `path_pattern` is not null or `resource_type` <> 'page' and `resource_id` is not null and `path_pattern` is null),
  CONSTRAINT `seo_image_source` CHECK (`og_image_media_id` is null or `og_image_url` is null)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `favorites` (
  `member_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `attraction_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`member_id`,`attraction_id`),
  KEY `favorite_attraction` (`attraction_id`),
  KEY `favorite_listing` (`member_id`,`created_at`,`attraction_id`),
  CONSTRAINT `favorite_attraction` FOREIGN KEY (`attraction_id`) REFERENCES `attractions` (`id`),
  CONSTRAINT `favorite_member` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `film_aliases` (
  `path` varchar(255) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `film_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  PRIMARY KEY (`path`),
  KEY `fk_alias_film` (`film_id`),
  CONSTRAINT `fk_alias_film` FOREIGN KEY (`film_id`) REFERENCES `films` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `film_screenings` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `film_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `starts_at` datetime NOT NULL,
  `ticket_url` varchar(2000) NOT NULL DEFAULT '',
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `film_start` (`film_id`,`starts_at`),
  KEY `screening_start` (`starts_at`,`film_id`,`id`),
  CONSTRAINT `fk_screening_film` FOREIGN KEY (`film_id`) REFERENCES `films` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `films` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `prototype_id` int(10) unsigned DEFAULT NULL,
  `slug` varchar(160) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `title` varchar(255) NOT NULL,
  `genre` varchar(255) NOT NULL DEFAULT '',
  `synopsis` mediumtext NOT NULL DEFAULT '',
  `poster_media_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `poster_url` varchar(2000) NOT NULL DEFAULT '',
  `poster_alt` varchar(255) DEFAULT NULL,
  `poster_source` varchar(255) DEFAULT NULL,
  `poster_license` varchar(255) DEFAULT NULL,
  `ticket_url` varchar(2000) NOT NULL DEFAULT '',
  `status` enum('draft','published','archived') NOT NULL DEFAULT 'draft',
  `publish_at` datetime NOT NULL DEFAULT current_timestamp(),
  `seo_title` varchar(160) NOT NULL DEFAULT '',
  `seo_description` varchar(500) NOT NULL DEFAULT '',
  `created_by` char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `updated_by` char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `version` int(10) unsigned NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp(),
  `deleted_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`),
  UNIQUE KEY `prototype_id` (`prototype_id`),
  KEY `fk_film_poster` (`poster_media_id`),
  KEY `fk_film_creator` (`created_by`),
  KEY `fk_film_editor` (`updated_by`),
  KEY `film_public` (`status`,`deleted_at`,`publish_at`,`id`),
  KEY `film_admin` (`deleted_at`,`updated_at`,`id`),
  CONSTRAINT `fk_film_creator` FOREIGN KEY (`created_by`) REFERENCES `admin_users` (`id`),
  CONSTRAINT `fk_film_editor` FOREIGN KEY (`updated_by`) REFERENCES `admin_users` (`id`),
  CONSTRAINT `fk_film_poster` FOREIGN KEY (`poster_media_id`) REFERENCES `media_assets` (`id`),
  CONSTRAINT `film_poster_source` CHECK (`poster_media_id` is null or `poster_url` = '')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `itineraries` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `member_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `title` varchar(200) NOT NULL DEFAULT '我的旅行計畫',
  `trip_date` date DEFAULT NULL,
  `status` varchar(20) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL DEFAULT 'active',
  `version` int(10) unsigned NOT NULL DEFAULT 1,
  `current_slot` tinyint(3) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `deleted_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `member_current` (`member_id`,`current_slot`),
  CONSTRAINT `itinerary_member` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`),
  CONSTRAINT `current_itinerary_slot` CHECK (`current_slot` is null or `current_slot` = 1),
  CONSTRAINT `deleted_itinerary_slot` CHECK (`deleted_at` is null or `current_slot` is null)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `itinerary_items` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `itinerary_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `attraction_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `sort_order` int(10) unsigned NOT NULL,
  `planned_time` time DEFAULT NULL,
  `note` text NOT NULL DEFAULT '',
  `snapshot_name` varchar(120) NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `itinerary_attraction` (`itinerary_id`,`attraction_id`),
  UNIQUE KEY `itinerary_order` (`itinerary_id`,`sort_order`),
  KEY `item_attraction` (`attraction_id`),
  CONSTRAINT `item_attraction` FOREIGN KEY (`attraction_id`) REFERENCES `attractions` (`id`),
  CONSTRAINT `item_itinerary` FOREIGN KEY (`itinerary_id`) REFERENCES `itineraries` (`id`),
  CONSTRAINT `positive_item_order` CHECK (`sort_order` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `media_assets` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `storage_key` varchar(80) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `mime_type` varchar(40) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `width` int(10) unsigned NOT NULL,
  `height` int(10) unsigned NOT NULL,
  `byte_size` int(10) unsigned NOT NULL,
  `alt` varchar(255) NOT NULL,
  `source` varchar(255) NOT NULL DEFAULT '',
  `license` varchar(255) NOT NULL DEFAULT '',
  `module` varchar(40) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `uploaded_by` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `storage_key` (`storage_key`),
  KEY `fk_media_admin` (`uploaded_by`),
  KEY `media_module_created` (`module`,`created_at`,`id`),
  CONSTRAINT `fk_media_admin` FOREIGN KEY (`uploaded_by`) REFERENCES `admin_users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `member_consents` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `member_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `document_key` varchar(40) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `document_version` varchar(80) NOT NULL,
  `accepted_at` datetime NOT NULL DEFAULT current_timestamp(),
  `source` varchar(40) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `ip_hash` char(64) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `consent_version` (`member_id`,`document_key`,`document_version`),
  CONSTRAINT `1` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `members` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `email` varchar(254) NOT NULL,
  `display_name` varchar(80) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `status` enum('active','disabled') NOT NULL DEFAULT 'active',
  `email_verified_at` datetime DEFAULT NULL,
  `last_login_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `deleted_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `merchants` (
  `attraction_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `name` varchar(255) NOT NULL DEFAULT '',
  `district` varchar(20) NOT NULL DEFAULT '',
  `address` varchar(255) NOT NULL DEFAULT '',
  `phone` varchar(80) NOT NULL DEFAULT '',
  `website` varchar(2000) NOT NULL DEFAULT '',
  `status` enum('active','inactive') NOT NULL DEFAULT 'inactive',
  `version` int(10) unsigned NOT NULL DEFAULT 1,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp(),
  `deleted_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `merchant_attraction` (`attraction_id`),
  CONSTRAINT `fk_merchant_attraction` FOREIGN KEY (`attraction_id`) REFERENCES `attractions` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `news_aliases` (
  `path` varchar(255) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `news_post_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  PRIMARY KEY (`path`),
  KEY `fk_news_alias` (`news_post_id`),
  CONSTRAINT `fk_news_alias` FOREIGN KEY (`news_post_id`) REFERENCES `news_posts` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `news_posts` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `slug` varchar(160) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `prototype_id` smallint(5) unsigned DEFAULT NULL,
  `type` enum('event','city') NOT NULL,
  `title` varchar(255) NOT NULL,
  `summary` varchar(500) NOT NULL DEFAULT '',
  `body` mediumtext NOT NULL DEFAULT '',
  `cover_media_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `cover_url` varchar(2000) NOT NULL DEFAULT '',
  `cover_alt` varchar(255) NOT NULL DEFAULT '',
  `cover_source` varchar(255) NOT NULL DEFAULT '',
  `cover_license` varchar(255) NOT NULL DEFAULT '',
  `event_starts_at` datetime DEFAULT NULL,
  `event_ends_at` datetime DEFAULT NULL,
  `event_label` varchar(255) NOT NULL DEFAULT '',
  `event_location` varchar(255) NOT NULL DEFAULT '',
  `status` enum('draft','published','archived') NOT NULL DEFAULT 'draft',
  `publish_at` datetime NOT NULL,
  `seo_title` varchar(160) NOT NULL DEFAULT '',
  `seo_description` varchar(500) NOT NULL DEFAULT '',
  `created_by` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `updated_by` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `version` int(10) unsigned NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp(),
  `deleted_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`),
  UNIQUE KEY `prototype_id` (`prototype_id`),
  KEY `fk_news_cover` (`cover_media_id`),
  KEY `fk_news_creator` (`created_by`),
  KEY `fk_news_editor` (`updated_by`),
  KEY `news_public` (`deleted_at`,`status`,`publish_at`,`id`),
  CONSTRAINT `fk_news_cover` FOREIGN KEY (`cover_media_id`) REFERENCES `media_assets` (`id`),
  CONSTRAINT `fk_news_creator` FOREIGN KEY (`created_by`) REFERENCES `admin_users` (`id`),
  CONSTRAINT `fk_news_editor` FOREIGN KEY (`updated_by`) REFERENCES `admin_users` (`id`),
  CONSTRAINT `chk_news_title` CHECK (char_length(trim(`title`)) > 0),
  CONSTRAINT `chk_news_period` CHECK (`event_starts_at` is null or `event_ends_at` is null or `event_ends_at` >= `event_starts_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `offer_aliases` (
  `path` varchar(255) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `offer_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  PRIMARY KEY (`path`),
  KEY `fk_offer_alias` (`offer_id`),
  CONSTRAINT `fk_offer_alias` FOREIGN KEY (`offer_id`) REFERENCES `offers` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `offers` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `slug` varchar(160) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `prototype_id` smallint(5) unsigned DEFAULT NULL,
  `merchant_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `title` varchar(255) NOT NULL,
  `discount_text` varchar(255) NOT NULL,
  `description` mediumtext NOT NULL DEFAULT '',
  `terms` mediumtext NOT NULL,
  `cover_media_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `cover_url` varchar(2000) NOT NULL DEFAULT '',
  `cover_alt` varchar(255) NOT NULL DEFAULT '',
  `cover_source` varchar(255) NOT NULL DEFAULT '',
  `cover_license` varchar(255) NOT NULL DEFAULT '',
  `valid_from` date DEFAULT NULL,
  `valid_to` date DEFAULT NULL,
  `status` enum('draft','published','archived') NOT NULL DEFAULT 'draft',
  `publish_at` datetime NOT NULL,
  `seo_title` varchar(160) NOT NULL DEFAULT '',
  `seo_description` varchar(500) NOT NULL DEFAULT '',
  `created_by` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `updated_by` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `version` int(10) unsigned NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp(),
  `deleted_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`),
  UNIQUE KEY `prototype_id` (`prototype_id`),
  KEY `fk_offer_merchant` (`merchant_id`),
  KEY `fk_offer_cover` (`cover_media_id`),
  KEY `fk_offer_creator` (`created_by`),
  KEY `fk_offer_editor` (`updated_by`),
  KEY `offer_public` (`deleted_at`,`status`,`publish_at`,`id`),
  CONSTRAINT `fk_offer_cover` FOREIGN KEY (`cover_media_id`) REFERENCES `media_assets` (`id`),
  CONSTRAINT `fk_offer_creator` FOREIGN KEY (`created_by`) REFERENCES `admin_users` (`id`),
  CONSTRAINT `fk_offer_editor` FOREIGN KEY (`updated_by`) REFERENCES `admin_users` (`id`),
  CONSTRAINT `fk_offer_merchant` FOREIGN KEY (`merchant_id`) REFERENCES `merchants` (`id`),
  CONSTRAINT `chk_offer_required` CHECK (char_length(trim(`title`)) > 0 and char_length(trim(`discount_text`)) > 0 and char_length(trim(`terms`)) > 0),
  CONSTRAINT `chk_offer_period` CHECK (`valid_from` is null or `valid_to` is null or `valid_to` >= `valid_from`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `password_reset_tokens` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `member_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `admin_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `token_hash` char(64) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `purpose` enum('member-reset','admin-reset') NOT NULL,
  `expires_at` datetime NOT NULL,
  `used_at` datetime DEFAULT NULL,
  `revoked_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `token_hash` (`token_hash`),
  KEY `member_reset` (`member_id`,`revoked_at`),
  KEY `admin_reset` (`admin_id`,`revoked_at`),
  KEY `expiry_cleanup` (`expires_at`),
  CONSTRAINT `1` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`),
  CONSTRAINT `2` FOREIGN KEY (`admin_id`) REFERENCES `admin_users` (`id`),
  CONSTRAINT `reset_owner` CHECK (`member_id` is null <> (`admin_id` is null))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `permissions` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `module_key` varchar(40) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `action_key` enum('view','create','edit','delete') NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `module_action` (`module_key`,`action_key`)
) ENGINE=InnoDB AUTO_INCREMENT=161 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
INSERT INTO `permissions` VALUES
(25,'admins','view'),
(26,'admins','create'),
(27,'admins','edit'),
(28,'admins','delete'),
(5,'attractions','view'),
(6,'attractions','create'),
(7,'attractions','edit'),
(8,'attractions','delete'),
(1,'dashboard','view'),
(2,'dashboard','create'),
(3,'dashboard','edit'),
(4,'dashboard','delete'),
(9,'films','view'),
(10,'films','create'),
(11,'films','edit'),
(12,'films','delete'),
(33,'members','view'),
(34,'members','create'),
(35,'members','edit'),
(36,'members','delete'),
(13,'news','view'),
(14,'news','create'),
(15,'news','edit'),
(16,'news','delete'),
(17,'offers','view'),
(18,'offers','create'),
(19,'offers','edit'),
(20,'offers','delete'),
(29,'permissions','view'),
(30,'permissions','create'),
(31,'permissions','edit'),
(32,'permissions','delete'),
(21,'routes','view'),
(22,'routes','create'),
(23,'routes','edit'),
(24,'routes','delete'),
(37,'settings','view'),
(38,'settings','create'),
(39,'settings','edit'),
(40,'settings','delete');
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `role_permissions` (
  `role_id` varchar(40) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `permission_id` int(10) unsigned NOT NULL,
  `allowed` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`role_id`,`permission_id`),
  KEY `permission_id` (`permission_id`),
  CONSTRAINT `1` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`),
  CONSTRAINT `2` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
INSERT INTO `role_permissions` VALUES
('content-editor',1,1),
('content-editor',2,0),
('content-editor',3,0),
('content-editor',4,0),
('content-editor',5,1),
('content-editor',6,1),
('content-editor',7,1),
('content-editor',8,1),
('content-editor',9,1),
('content-editor',10,1),
('content-editor',11,1),
('content-editor',12,1),
('content-editor',13,1),
('content-editor',14,1),
('content-editor',15,1),
('content-editor',16,1),
('content-editor',17,1),
('content-editor',18,1),
('content-editor',19,1),
('content-editor',20,1),
('content-editor',21,1),
('content-editor',22,1),
('content-editor',23,1),
('content-editor',24,1),
('content-editor',25,1),
('content-editor',26,1),
('content-editor',27,1),
('content-editor',28,1),
('content-editor',29,1),
('content-editor',30,0),
('content-editor',31,1),
('content-editor',32,0),
('content-editor',33,0),
('content-editor',34,0),
('content-editor',35,0),
('content-editor',36,0),
('content-editor',37,0),
('content-editor',38,0),
('content-editor',39,0),
('content-editor',40,0),
('news-editor',1,1),
('news-editor',2,0),
('news-editor',3,0),
('news-editor',4,0),
('news-editor',5,0),
('news-editor',6,0),
('news-editor',7,0),
('news-editor',8,0),
('news-editor',9,1),
('news-editor',10,1),
('news-editor',11,1),
('news-editor',12,0),
('news-editor',13,1),
('news-editor',14,1),
('news-editor',15,1),
('news-editor',16,0),
('news-editor',17,0),
('news-editor',18,0),
('news-editor',19,0),
('news-editor',20,0),
('news-editor',21,0),
('news-editor',22,0),
('news-editor',23,0),
('news-editor',24,0),
('news-editor',25,0),
('news-editor',26,0),
('news-editor',27,0),
('news-editor',28,0),
('news-editor',29,0),
('news-editor',30,0),
('news-editor',31,0),
('news-editor',32,0),
('news-editor',33,0),
('news-editor',34,0),
('news-editor',35,0),
('news-editor',36,0),
('news-editor',37,0),
('news-editor',38,0),
('news-editor',39,0),
('news-editor',40,0),
('root',1,1),
('root',2,1),
('root',3,1),
('root',4,1),
('root',5,1),
('root',6,1),
('root',7,1),
('root',8,1),
('root',9,1),
('root',10,1),
('root',11,1),
('root',12,1),
('root',13,1),
('root',14,1),
('root',15,1),
('root',16,1),
('root',17,1),
('root',18,1),
('root',19,1),
('root',20,1),
('root',21,1),
('root',22,1),
('root',23,1),
('root',24,1),
('root',25,1),
('root',26,1),
('root',27,1),
('root',28,1),
('root',29,1),
('root',30,1),
('root',31,1),
('root',32,1),
('root',33,1),
('root',34,1),
('root',35,1),
('root',36,1),
('root',37,1),
('root',38,1),
('root',39,1),
('root',40,1),
('viewer',1,1),
('viewer',2,0),
('viewer',3,0),
('viewer',4,0),
('viewer',5,1),
('viewer',6,0),
('viewer',7,0),
('viewer',8,0),
('viewer',9,1),
('viewer',10,0),
('viewer',11,0),
('viewer',12,0),
('viewer',13,1),
('viewer',14,0),
('viewer',15,0),
('viewer',16,0),
('viewer',17,1),
('viewer',18,0),
('viewer',19,0),
('viewer',20,0),
('viewer',21,1),
('viewer',22,0),
('viewer',23,0),
('viewer',24,0),
('viewer',25,0),
('viewer',26,0),
('viewer',27,0),
('viewer',28,0),
('viewer',29,0),
('viewer',30,0),
('viewer',31,0),
('viewer',32,0),
('viewer',33,0),
('viewer',34,0),
('viewer',35,0),
('viewer',36,0),
('viewer',37,0),
('viewer',38,0),
('viewer',39,0),
('viewer',40,0);
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `roles` (
  `id` varchar(40) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `name` varchar(80) NOT NULL,
  `description` varchar(255) NOT NULL,
  `is_system` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
INSERT INTO `roles` VALUES
('content-editor','內容管理員','內容管理員起始權限範本',1,'2026-12-03 09:38:31'),
('news-editor','映演與消息編輯','映演與消息編輯起始權限範本',1,'2026-12-03 09:38:31'),
('root','系統管理員','系統管理員起始權限範本',1,'2026-12-03 09:38:31'),
('viewer','唯讀檢視者','唯讀檢視者起始權限範本',1,'2026-12-03 09:38:32');
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_uca1400_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_AUTO_CREATE_USER,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=CURRENT_USER*/ /*!50003 TRIGGER IF NOT EXISTS protect_root_role_update BEFORE UPDATE ON roles FOR EACH ROW
BEGIN
    IF OLD.id='root' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Root role cannot be changed';
    END IF;
END 
*/;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = utf8mb4 */ ;
/*!50003 SET character_set_results = utf8mb4 */ ;
/*!50003 SET collation_connection  = utf8mb4_uca1400_ai_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_AUTO_CREATE_USER,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=CURRENT_USER*/ /*!50003 TRIGGER IF NOT EXISTS protect_system_role BEFORE DELETE ON roles FOR EACH ROW
BEGIN
    IF OLD.is_system=1 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='System roles cannot be deleted';
    END IF;
END 
*/;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `route_attractions` (
  `route_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `attraction_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `sort_order` int(10) unsigned NOT NULL,
  `suggested_time` time DEFAULT NULL,
  `note` varchar(2000) NOT NULL DEFAULT '',
  PRIMARY KEY (`route_id`,`attraction_id`),
  UNIQUE KEY `route_stop_order` (`route_id`,`sort_order`),
  KEY `route_item_attraction` (`attraction_id`),
  CONSTRAINT `fk_route_item_attraction` FOREIGN KEY (`attraction_id`) REFERENCES `attractions` (`id`),
  CONSTRAINT `fk_route_item_route` FOREIGN KEY (`route_id`) REFERENCES `routes` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `routes` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `title` varchar(160) NOT NULL,
  `status` enum('draft','published','archived') NOT NULL DEFAULT 'draft',
  `version` int(10) unsigned NOT NULL DEFAULT 1,
  `slug` varchar(160) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `theme` varchar(255) NOT NULL DEFAULT '',
  `summary` text NOT NULL DEFAULT '',
  `duration_minutes` int(10) unsigned DEFAULT NULL,
  `sort_order` int(10) unsigned NOT NULL DEFAULT 0,
  `published_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `deleted_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `route_slug` (`slug`),
  KEY `route_public` (`deleted_at`,`status`,`sort_order`,`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `schema_migrations` (
  `version` varchar(100) NOT NULL,
  `checksum` char(64) NOT NULL,
  `applied_statements` int(10) unsigned NOT NULL DEFAULT 0,
  `applied_at` datetime DEFAULT NULL,
  PRIMARY KEY (`version`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
INSERT INTO `schema_migrations` VALUES
('001_identity.sql','091298a098555cd4241ac530a3bbd88448dce2bcce738e06dc85315dc91d00c9',21,'2026-12-03 09:38:30'),
('002_admin_preview.sql','6edb9897f309bfeb6f582e1bb1a42f163df4cd5db17769242a87d2a39d92f3ea',2,'2026-12-03 09:38:30'),
('002_attractions.sql','54d7658fb7fe02f44ec27ab19ed1821dbe0e5ee6ec76f6be5d8236b614950ceb',7,'2026-12-03 09:38:30'),
('003_attraction_review.sql','854766c9520509fca509f77816346ced4ee74586448976ba0ab7e2bd081d4255',2,'2026-12-03 09:38:30'),
('004_opening_hours.sql','9541c2ba718149487e8459cc02c4fd188e930038282ab8f755706c2da161462c',1,'2026-12-03 09:38:30'),
('005_admin_account_specification.sql','6f810bac6a6a9724ac9f9b8eb3307b9efa82558ed548b06580ded6bf7ba73ad2',2,'2026-12-03 09:38:30'),
('006_attraction_specification.sql','5e7b9bf196a8bf6a5da06017738fa18d3cabc48a11e3c8a88c498c794677cf8e',2,'2026-12-03 09:38:31'),
('007_approved_authentication_policy.sql','d6f84aa02b3e9c73dfa40f12f6b2e13d2beb8f93a3c0a443e6623d4c24255630',2,'2026-12-03 09:38:31'),
('008_root_identity_bytes.sql','55d7d6c73d050399f3cd6207b8b5d7e7a788942ba475af9ead49d1fd6e0a8022',1,'2026-12-03 09:38:31'),
('009_attraction_phone.sql','7f8f8cd7f8d4ff5bafb95aa8a96ff5574f986a8212d3b5deaf9cd8b1f3ce5e98',1,'2026-12-03 09:38:31'),
('010_films_and_screenings.sql','4d6a82cd74e4bef089c853c26dc394e3890accf3f7718be34cc0d0c397b9edf7',2,'2026-12-03 09:38:31'),
('011_film_aliases.sql','3566ce544258aa06e191ac1b0c3622a6f681429d6f8563c710470f4174df0756',1,'2026-12-03 09:38:31'),
('012_merchants_profile.sql','427191420e6705b3998a6e104c181c073bd12f8ccb4afaacffddd24533fceb25',4,'2026-12-03 09:38:31'),
('013_news_posts.sql','2452cf686a1431768cc5c3d83918011773b5888f734eedf1b6c2deccf8fc6d91',2,'2026-12-03 09:38:31'),
('014_offers.sql','dd478f6ed445ddfc87c1bfed34835ddfd340d1970f5b5c4fec008edd54955406',2,'2026-12-03 09:38:31'),
('015_member_favorites.sql','f068e879df03d177aad2b1bcadc63416dc26d8c9ca71561ae39add06f2407d0a',1,'2026-12-03 09:38:31'),
('016_member_itineraries.sql','b49c8657ed3dc97de9a268de31e2d80a1a6c5ef88aec030d14c3f79b22bf9c10',2,'2026-12-03 09:38:31'),
('017_site_seo.sql','e1c008fa8928b46fdb38c5545ae02a37e981b0b57ff4ff4ca9f70b2b0f22f291',2,'2026-12-03 09:38:31'),
('018_recommended_routes.sql','d4e7f8576f72dcd2058481412ff05660dbfda5662601132743ba48eef90ce90e',4,'2026-12-03 09:38:31'),
('019_public_search.sql','eb71efd4ed1021bc74f46c190ae738e331c7e5f6dc858c8c501fb4ba8ad9d754',1,'2026-12-03 09:38:31'),
('021_prototype_ids.sql','35f60028b0a27dcdddf4a6dc53ed165b8f8c753e640f82a8a209ca252584f1a8',8,'2026-12-03 09:38:31'),
('022_museum_demo_photo_description.sql','4710daf4d35dca9994488c5e99d69f61f64928dc6692c30a6c3d2c2e6a23bf76',1,'2026-12-03 09:38:31'),
('023_demo_photo_descriptions.sql','2fe24d827835034018406f375367a45b8933ae10f8ed9045d55305805bcf7ff5',16,'2026-12-03 09:38:31');
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `search_documents` (
  `generation` char(64) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `resource_type` varchar(16) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `resource_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `type_order` tinyint(3) unsigned NOT NULL,
  `title` varchar(255) NOT NULL,
  `summary` text NOT NULL,
  `search_text` mediumtext NOT NULL,
  `slug` varchar(160) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `url` varchar(255) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `thumbnail` text NOT NULL,
  `thumbnail_alt` text NOT NULL,
  PRIMARY KEY (`generation`,`resource_type`,`resource_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `sessions` (
  `id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `member_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `admin_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `token_hash` char(64) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `expires_at` datetime NOT NULL,
  `idle_expires_at` datetime NOT NULL,
  `last_seen_at` datetime NOT NULL,
  `revoked_at` datetime DEFAULT NULL,
  `ip_hash` char(64) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `user_agent_hash` char(64) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `preview_admin_id` char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `token_hash` (`token_hash`),
  KEY `member_revocation` (`member_id`,`revoked_at`),
  KEY `admin_revocation` (`admin_id`,`revoked_at`),
  KEY `expiry_cleanup` (`expires_at`),
  KEY `preview_admin_fk` (`preview_admin_id`),
  CONSTRAINT `1` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`),
  CONSTRAINT `2` FOREIGN KEY (`admin_id`) REFERENCES `admin_users` (`id`),
  CONSTRAINT `preview_admin_fk` FOREIGN KEY (`preview_admin_id`) REFERENCES `admin_users` (`id`),
  CONSTRAINT `session_owner` CHECK (`member_id` is null <> (`admin_id` is null)),
  CONSTRAINT `preview_admin_session` CHECK (`preview_admin_id` is null or `admin_id` is not null and `preview_admin_id` <> `admin_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `site_settings` (
  `key` varchar(80) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `value_json` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`value_json`)),
  `published` tinyint(1) NOT NULL DEFAULT 0,
  `version` int(10) unsigned NOT NULL,
  `updated_by` char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`key`),
  KEY `fk_setting_editor` (`updated_by`),
  CONSTRAINT `fk_setting_editor` FOREIGN KEY (`updated_by`) REFERENCES `admin_users` (`id`),
  CONSTRAINT `setting_version` CHECK (`version` > 0),
  CONSTRAINT `setting_published` CHECK (`published` in (0,1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

SET @OLD_AUTOCOMMIT=@@AUTOCOMMIT, @@AUTOCOMMIT=0;
COMMIT;
SET AUTOCOMMIT=@OLD_AUTOCOMMIT;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*M!100616 SET NOTE_VERBOSITY=@OLD_NOTE_VERBOSITY */;

