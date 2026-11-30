describe('CosmosDBService.getItem', () => {
  afterEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
  });

  it('should normalize Cosmos 404 responses into a standard not-found error', async () => {
    const { CosmosDBService } = await import('../shared/cosmosDbService');

    const container = {
      item: jest.fn(() => ({
        read: jest.fn().mockRejectedValue({
          statusCode: 404,
          body: { Errors: ['Resource Not Found'] },
        }),
      })),
    };

    await expect(
      CosmosDBService.getItem(container as any, 'user-123', 'user-123')
    ).rejects.toThrow('Item not found: user-123');
  });

  it('should preserve non-404 Cosmos errors', async () => {
    const { CosmosDBService } = await import('../shared/cosmosDbService');

    const expectedError = {
      statusCode: 500,
      message: 'Internal Server Error',
    };

    const container = {
      item: jest.fn(() => ({
        read: jest.fn().mockRejectedValue(expectedError),
      })),
    };

    await expect(
      CosmosDBService.getItem(container as any, 'user-123', 'user-123')
    ).rejects.toBe(expectedError);
  });
});