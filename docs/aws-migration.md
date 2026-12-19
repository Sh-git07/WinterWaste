# AWS Migration Guide (Future Cloud Deployment)

WinterWaste currently runs **100% locally** (`sam local start-api` + DynamoDB Local). No Cognito, S3, or SNS code is faked in the repository. Below is the exact swap plan when moving to AWS.

## 1. Authentication: `LocalJwtProvider` → `CognitoProvider`

- Current boundary: `AuthProvider` interface in [backend/src/lib/auth.ts](../backend/src/lib/auth.ts).
- Replacement:
  1. Add an `AWS::Cognito::UserPool` and `UserPoolClient` to `template.yaml` with a custom attribute `custom:role` (`donor` | `ngo` | `volunteer` | `admin`).
  2. Configure an HTTP API JWT Authorizer on `WinterWasteHttpApi` pointing at the User Pool issuer and client audience.
  3. Implement `CognitoProvider` implementing `AuthProvider` to read verified claims from `event.requestContext.authorizer.jwt.claims` (or verify RS256 tokens via JWKS if invoked directly).
  4. Move password hashing/login/signup screens to Cognito Hosted UI or `aws-amplify` / `InitiateAuth`, keeping `admin` assignment restricted to a Post-Confirmation Lambda or admin CLI.
  5. Remove `JWT_SECRET` from Lambda environment variables.

## 2. Images: `DynamoDataUrlStorageAdapter` → `S3PresignedPostAdapter`

- Current boundary: `StorageAdapter` interface in [backend/src/services/storage.ts](../backend/src/services/storage.ts), storing ≤150 KB JPEG data URLs in DynamoDB.
- Replacement:
  1. Add a private `AWS::S3::Bucket` with Block Public Access, lifecycle expiration (e.g., 30 days), and CORS for the frontend origin.
  2. Add `POST /api/uploads/presign` (donor role only) returning a short-lived S3 presigned POST policy scoped to `donations/<donorId>/<uuid>.jpg`, max content length 2 MB, `Content-Type: image/jpeg`.
  3. Client uploads directly to S3 and sends `imageKey` instead of `imageData` in `POST /api/donations`.
  4. Grant `DonationsFunction` least-privilege `s3:PutObject` / `s3:GetObject` on the bucket prefix and serve read views with short-lived presigned GET URLs (or CloudFront signed URLs).

## 3. Notifications: In-App DynamoDB → Amazon SNS / SES

- Current boundary: [backend/src/services/notifications.ts](../backend/src/services/notifications.ts) writes `NOTIF#<userId>` items in DynamoDB.
- Replacement:
  1. Keep DynamoDB in-app notifications as the durable audit feed.
  2. Publish domain events (`claimed`, `volunteer_assigned`, `delivered`, `deadline_approaching`) to an SNS topic or EventBridge bus.
  3. Subscribe SMS (SNS), email (SES), or Web Push fan-out Lambdas with opt-in preferences per user, especially for `deadline_approaching` on `hot_meal` listings.

## 4. Winter Guide Assistant: Rule-Based → Amazon Bedrock (Optional)

- Current boundary: Deterministic journey tracker (`computeJourneyStep`) and curated EN/HI FAQ matcher in [frontend/src/guide/](../frontend/src/guide/).
- Future option:
  1. Keep the deterministic journey state machine (`computeJourneyStep`) as the source of truth for progress and navigation.
  2. Optionally add a backend `/api/guide/ask` Lambda backed by **Amazon Bedrock** (e.g., Knowledge Bases over food-safety SOPs) for open-ended questions, while falling back to the rule-based FAQ when offline. *(Not implemented locally.)*

## 5. DynamoDB & Secrets

- Remove `DYNAMODB_ENDPOINT` so `getDocClient()` automatically uses IAM execution role credentials and the regional AWS DynamoDB endpoint.
- Use `AWS::SecretsManager::Secret` or SSM Parameter Store if any custom secret remains.
- EventBridge `ExpirySchedule` (`rate(5 minutes)`) is already declared in `template.yaml` and begins running automatically once deployed.
