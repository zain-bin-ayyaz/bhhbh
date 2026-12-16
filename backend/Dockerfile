# Backend image: Node.js 20 running the Express API
FROM node:20-alpine

WORKDIR /app

# Install dependencies first (cached layer)
COPY package*.json ./
RUN npm install --omit=dev

# Copy the source code
COPY src ./src

EXPOSE 5000
CMD ["npm", "start"]
