import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { AWS_REGION, DYNAMODB_ENDPOINT } from './config';

let cachedClient: DynamoDBDocumentClient | null = null;

export function getDocClient(): DynamoDBDocumentClient {
  if (cachedClient) return cachedClient;

  const clientConfig: ConstructorParameters<typeof DynamoDBClient>[0] = {
    region: AWS_REGION,
  };

  if (DYNAMODB_ENDPOINT) {
    clientConfig.endpoint = DYNAMODB_ENDPOINT;
    clientConfig.credentials = {
      accessKeyId: 'local',
      secretAccessKey: 'local',
    };
  }

  const rawClient = new DynamoDBClient(clientConfig);
  cachedClient = DynamoDBDocumentClient.from(rawClient, {
    marshallOptions: {
      removeUndefinedValues: true,
    },
  });
  return cachedClient;
}
