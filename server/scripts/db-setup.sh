#!/bin/bash

# Database setup script for development
# This script combines all the steps needed to set up a fresh development database
#
# Usage:
#   yarn db:setup           - Normal setup (creates/starts DB if needed)
#   yarn db:setup --reset   - Reset database (drops containers and volumes first)

set -e  # Exit on any error

echo "🚀 Starting database setup..."

# Check for reset flag
RESET_DB=false
if [ "$1" = "--reset" ]; then
    RESET_DB=true
fi

# Function to check if database is ready
wait_for_db() {
    echo "⏳ Waiting for database to be ready..."
    local max_attempts=30
    local attempt=1
    
    # Get the container name dynamically
    local container_name=$(docker compose ps -q db 2>/dev/null)
    if [ -z "$container_name" ]; then
        echo "❌ Could not find database container"
        exit 1
    fi
    
    while [ $attempt -le $max_attempts ]; do
        if docker exec "$container_name" pg_isready -h localhost -p 5432 -U postgres -q 2>/dev/null; then
            echo "✅ Database is ready!"
            return 0
        fi
        echo "   Attempt $attempt/$max_attempts - waiting..."
        sleep 2
        ((attempt++))
    done
    
    echo "❌ Database failed to become ready after $max_attempts attempts"
    exit 1
}

# Function to check if .env file exists
check_env_file() {
    if [ ! -f .env ]; then
        echo "❌ Error: .env file not found in the server directory"
        echo "Please create a .env file with the following variables:"
        echo "  DATABASE_URL=\"postgresql://postgres:your_password@localhost:5432/postgres?schema=public\""
        echo "  DB_USER=postgres"
        echo "  DB_PASSWORD=your_secure_password_here"
        exit 1
    fi
    
    # Check if DB_PASSWORD is set
    if ! grep -q "^DB_PASSWORD=" .env; then
        echo "❌ Error: DB_PASSWORD not found in .env file"
        echo "Please add DB_PASSWORD=your_secure_password_here to your .env file"
        exit 1
    fi
    
    echo "✅ Environment file found and validated"
}

# Function to reset database (if requested)
reset_database() {
    if [ "$RESET_DB" = true ]; then
        echo "🔄 Resetting database (removing containers and volumes)..."
        docker compose down -v 2>/dev/null || true
        echo "✅ Database reset completed"
    fi
}

# Function to start database container
start_database() {
    echo "🐳 Starting database container..."
    
    # Check if container is already running
    if docker compose ps | grep -q "Up"; then
        echo "✅ Database container is already running"
    else
        echo "   Starting PostgreSQL container..."
        yarn db:up
        echo "✅ Database container started"
    fi
}

# Function to apply migrations
apply_migrations() {
    echo "🔄 Applying database migrations..."
    if ! yarn db:migrate; then
        echo "❌ Migration failed"
        exit 1
    fi
    echo "✅ Migrations applied successfully"
}

# Function to build and run seed
seed_database() {
    echo "🌱 Compiling and running seed data..."
    
    # Build the seed script
    echo "   Compiling seed script..."
    if ! yarn build:seed; then
        echo "❌ Seed compilation failed"
        exit 1
    fi
    
    # Run the seed script
    echo "   Running seed script..."
    if ! yarn db:seed; then
        echo "❌ Seed execution failed"
        exit 1
    fi
    
    echo "✅ Database seeded successfully"
}

# Main execution
main() {
    echo ""
    echo "🎯 Setting up development database..."
    if [ "$RESET_DB" = true ]; then
        echo "   This will reset and recreate the database:"
    else
        echo "   This will:"
    fi
    echo "   1. Check environment configuration"
    if [ "$RESET_DB" = true ]; then
        echo "   2. Reset database (remove containers and volumes)"
        echo "   3. Start the database container"
        echo "   4. Wait for database readiness"
        echo "   5. Apply migrations and generate Prisma client"
        echo "   6. Compile and run seed data"
    else
        echo "   2. Start the database container (if needed)"
        echo "   3. Wait for database readiness"
        echo "   4. Apply migrations and generate Prisma client"
        echo "   5. Compile and run seed data"
    fi
    echo ""
    
    # Step 1: Check environment
    check_env_file
    
    # Step 2: Reset database if requested
    reset_database
    
    # Step 3: Start database
    start_database
    
    # Step 4: Wait for database to be ready
    wait_for_db
    
    # Step 5: Apply migrations
    apply_migrations
    
    # Step 6: Seed database
    seed_database
    
    echo ""
    echo "🎉 Database setup completed successfully!"
    echo "   Your development database is now ready to use."
    echo "   You can start the development server with: yarn dev"
    echo ""
}

# Run main function, catch any errors
if ! main "$@"; then
    echo ""
    echo "❌ Database setup failed!"
    echo "   Please check the error messages above and try again."
    echo ""
    echo "   Common solutions:"
    echo "   • Ensure Docker is running: docker --version"
    echo "   • Check your .env file has DB_PASSWORD set"
    echo "   • Try resetting the database: yarn db:setup --reset"
    echo "   • For network issues, wait a few minutes and retry"
    echo ""
    echo "   You can also run the individual steps manually:"
    echo "   1. yarn db:up"
    echo "   2. yarn db:migrate" 
    echo "   3. yarn build:seed"
    echo "   4. yarn db:seed"
    echo ""
    exit 1
fi