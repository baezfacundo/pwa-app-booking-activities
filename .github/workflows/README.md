# GitHub Actions Workflows

## Deploy Frontend to Azure Storage

This workflow automatically deploys the `frontend/magic-performance-app` to an Azure Storage Account static website whenever changes are merged to the `main` branch.

### Required Secrets

You need to configure the following secrets in your GitHub repository settings (Settings → Secrets and variables → Actions):

#### Azure Authentication (using Federated Identity/OIDC - Recommended)

1. **AZURE_CLIENT_ID**: The Application (client) ID of the Azure AD app registration
2. **AZURE_TENANT_ID**: The Directory (tenant) ID of your Azure AD
3. **AZURE_SUBSCRIPTION_ID**: Your Azure subscription ID

#### Azure Storage Configuration

4. **AZURE_STORAGE_ACCOUNT_NAME**: Name of your Azure Storage Account (e.g., `mystorageaccount`)

#### Optional: CDN Configuration

5. **AZURE_RESOURCE_GROUP**: Resource group name (required only if using CDN)
6. **AZURE_CDN_PROFILE_NAME**: CDN profile name (optional, for cache purging)
7. **AZURE_CDN_ENDPOINT_NAME**: CDN endpoint name (optional, for cache purging)

#### Optional: Repository Variables

Configure these in Settings → Secrets and variables → Actions → Variables tab:

- **AZURE_CDN_ENABLED**: Set to `true` to enable CDN cache purging after deployment (default: `false`)

### Setup Instructions

#### 1. Create Azure Storage Account with Static Website

```bash
# Create resource group (if not exists)
az group create --name <resource-group-name> --location eastus

# Create storage account
az storage account create \
  --name <storage-account-name> \
  --resource-group <resource-group-name> \
  --location eastus \
  --sku Standard_LRS \
  --kind StorageV2

# Enable static website hosting
az storage blob service-properties update \
  --account-name <storage-account-name> \
  --static-website \
  --index-document index.html \
  --404-document index.html
```

#### 2. Configure Azure AD App Registration for OIDC

```bash
# Create an Azure AD app registration
az ad app create --display-name "GitHub-Actions-FB-PWA-POC"

# Get the Application (client) ID
APP_ID=$(az ad app list --display-name "GitHub-Actions-FB-PWA-POC" --query [0].appId -o tsv)

# Create a service principal
az ad sp create --id $APP_ID

# Get the Object ID of the service principal
OBJECT_ID=$(az ad sp list --filter "appId eq '$APP_ID'" --query [0].id -o tsv)

# Add federated credentials for GitHub Actions
# Replace <your-org>/<your-repo> with your actual GitHub repository
az ad app federated-credential create \
  --id $APP_ID \
  --parameters '{
    "name": "github-actions-fb-pwa-poc",
    "issuer": "https://token.actions.githubusercontent.com",
    "subject": "repo:<your-org>/<your-repo>:ref:refs/heads/main",
    "audiences": ["api://AzureADTokenExchange"]
  }'

# Grant the service principal access to the storage account
az role assignment create \
  --assignee $OBJECT_ID \
  --role "Storage Blob Data Contributor" \
  --scope "/subscriptions/<subscription-id>/resourceGroups/<resource-group-name>/providers/Microsoft.Storage/storageAccounts/<storage-account-name>"
```

#### 3. Add Secrets to GitHub

Navigate to your GitHub repository:
- Go to Settings → Secrets and variables → Actions
- Click "New repository secret"
- Add each required secret listed above

#### 4. (Optional) Configure Azure CDN

If you want to use Azure CDN for better performance:

```bash
# Create CDN profile
az cdn profile create \
  --name <cdn-profile-name> \
  --resource-group <resource-group-name> \
  --sku Standard_Microsoft

# Create CDN endpoint
# Note: The endpoint format varies by region (e.g., z13 for East US, z22 for West Europe)
# Get your storage endpoint with: az storage account show --name <storage-account-name> --query "primaryEndpoints.web" -o tsv
STORAGE_ENDPOINT=$(az storage account show --name <storage-account-name> --query "primaryEndpoints.web" -o tsv | sed 's/https:\/\///' | sed 's/\///')

az cdn endpoint create \
  --name <cdn-endpoint-name> \
  --profile-name <cdn-profile-name> \
  --resource-group <resource-group-name> \
  --origin $STORAGE_ENDPOINT \
  --origin-host-header $STORAGE_ENDPOINT
```

### Triggering the Workflow

The workflow will automatically run when:
- Changes are pushed to the `main` branch
- Changes affect files in `frontend/magic-performance-app/` directory
- The workflow file itself is modified

You can also manually trigger the workflow:
- Go to Actions → Deploy Frontend to Azure Storage
- Click "Run workflow"

### Accessing the Deployed Application

After successful deployment, your application will be available at:
- **Storage Account URL**: `https://<storage-account-name>.<region-code>.web.core.windows.net`
  - The region code varies (e.g., z13 for East US, z22 for West Europe)
  - Get your actual endpoint with: `az storage account show --name <storage-account-name> --query "primaryEndpoints.web" -o tsv`
- **CDN URL** (if configured): `https://<cdn-endpoint-name>.azureedge.net`

### Troubleshooting

1. **Authentication failures**: Ensure federated credentials are correctly configured with the right repository and branch
2. **Permission errors**: Verify the service principal has "Storage Blob Data Contributor" role
3. **Build failures**: Check Node.js version compatibility (workflow uses Node 20)
4. **Upload failures**: Ensure the storage account has static website enabled

### Workflow Features

- ✅ Automatic deployment on merge to main
- ✅ Manual deployment trigger option
- ✅ Node.js dependency caching for faster builds
- ✅ TypeScript compilation and Vite bundling
- ✅ Secure authentication using OIDC (no secrets in workflows)
- ✅ Optional CDN cache purging
- ✅ Path-based triggering (only runs when frontend changes)
