import { ChannelType, EmbedBuilder } from 'discord.js';
import { matchesTriggerEmoji } from './variables.js';

function buildStarboardEmbed(message, record) {
  const authorName = message.author?.displayName || message.author?.username || record.authorName || 'Member';
  const embed = new EmbedBuilder()
    .setColor(0xff3b3f)
    .setAuthor({ name: authorName })
    .setTitle('Starred message')
    .setURL(message.url)
    .setDescription((message.content || '').slice(0, 2000) || 'No text content.')
    .setFooter({ text: `${record.emoji} ${record.count} · #${message.channel?.name || 'channel'}` });
  if (message.createdAt) embed.setTimestamp(message.createdAt);
  const image = message.attachments?.find?.((attachment) => String(attachment.contentType || '').startsWith('image/'));
  if (image) embed.setImage(image.url);
  return embed;
}

function isPublicSourceChannel(channel, guild) {
  if (!channel || !guild?.roles?.everyone) return false;
  if (typeof channel.isTextBased === 'function' && !channel.isTextBased()) return false;
  if (typeof channel.isThread === 'function' && channel.isThread() && channel.type === ChannelType.PrivateThread) return false;
  if (typeof channel.permissionsFor === 'function') {
    const permissions = channel.permissionsFor(guild.roles.everyone);
    if (!permissions?.has?.('ViewChannel')) return false;
  }
  return true;
}

export function createStarboard({ getClient, getBotId, getSettings, getStorage, setStorage, deleteStorage }) {
  async function handleStarboard(reaction, user, added, message) {
    const client = getClient();
    const botId = getBotId();
    const settings = getSettings();
    const starboardChannelId = settings.starboardChannelId;
    if (!starboardChannelId) return;
    if (user?.bot) return;
    if (message.author?.bot) return;
    if (message.channelId === starboardChannelId) return;
    const guild = message.guild || client.guilds.cache.get(message.guildId);
    if (!isPublicSourceChannel(message.channel, guild)) return;
    const emoji = settings.starboardEmoji || '⭐';
    if (!matchesTriggerEmoji(emoji, reaction.emoji)) return;
    const threshold = Math.max(1, Number(settings.starboardThreshold) || 3);
    const count = Math.max(0, Number(reaction.count) || 0);
    const key = `starboard:${message.id}`;
    const record = getStorage(botId, key, null);
    const starboardChannel = client.channels.cache.get(starboardChannelId) || await client.channels.fetch(starboardChannelId).catch(() => null);
    if (!starboardChannel || !starboardChannel.isTextBased?.() || typeof starboardChannel.send !== 'function') return;
    if (!added && count < threshold) {
      if (!record) return;
      const existing = await starboardChannel.messages.fetch(record.starboardMessageId).catch(() => null);
      await existing?.delete?.().catch(() => {});
      deleteStorage(botId, key);
      return;
    }
    if (count < threshold) return;
    if (!record) {
      const nextRecord = {
        messageId: message.id,
        channelId: message.channelId,
        guildId: message.guildId,
        starboardChannelId,
        starboardMessageId: '',
        count,
        emoji,
        authorName: message.author?.displayName || message.author?.username || 'Member'
      };
      const sent = await starboardChannel.send({ embeds: [buildStarboardEmbed(message, nextRecord)] });
      nextRecord.starboardMessageId = sent.id;
      setStorage(botId, key, nextRecord);
      return;
    }
    record.count = count;
    record.emoji = emoji;
    const existing = await starboardChannel.messages.fetch(record.starboardMessageId).catch(() => null);
    if (existing) {
      await existing.edit({ embeds: [buildStarboardEmbed(message, record)] });
    } else {
      const sent = await starboardChannel.send({ embeds: [buildStarboardEmbed(message, record)] });
      record.starboardMessageId = sent.id;
    }
    setStorage(botId, key, record);
  }

  return { handleStarboard };
}
