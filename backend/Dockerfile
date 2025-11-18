# PSEUDOCODE:
# - Install deps and run Express API on 4000

FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --only=production
COPY index.js ./
EXPOSE 4000
CMD ["node", "index.js"]
