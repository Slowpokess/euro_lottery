/**
 * КОМПОНЕНТ ЛЕНТЫ АКТИВНОСТИ ПОЛЬЗОВАТЕЛЕЙ
 * Отображает реальную и симулированную активность для создания атмосферы живого сайта
 */

import React, { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { Badge } from 'react-bootstrap';
import { useTheme } from '../context/ThemeContext';
import activitySimulator from '../services/activitySimulator';
import logger from '../services/logger';

const ActivityFeed = ({ 
  maxItems = 8, 
  showHeader = true, 
  compact = false, 
  className = ''
}) => {
  const theme = useTheme();
  const [activities, setActivities] = useState([]);
  const [stats, setStats] = useState({});

  useEffect(() => {
    // Запускаем симулятор активности
    activitySimulator.start();
    
    // Получаем начальные активности
    setActivities(activitySimulator.getRecentActivities(maxItems));
    setStats(activitySimulator.getActivityStats());
    
    // Подписываемся на новые активности
    const unsubscribe = activitySimulator.subscribe('activity', (newActivity) => {
      setActivities(prev => {
        const updated = [newActivity, ...prev].slice(0, maxItems);
        return updated;
      });
      
      // Обновляем статистику
      setStats(activitySimulator.getActivityStats());
    });

    // Обновляем статистику каждые 30 секунд
    const statsInterval = setInterval(() => {
      setStats(activitySimulator.getActivityStats());
    }, 30000);

    return () => {
      unsubscribe();
      clearInterval(statsInterval);
    };
  }, [maxItems]);

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'urgent': return theme?.colors?.error || '#FF4444';
      case 'high': return theme?.colors?.warning || '#FF9800';
      case 'normal': return theme?.colors?.primary || '#4A3AFF';
      case 'low': return theme?.colors?.textMedium || '#6C757D';
      default: return theme?.colors?.textMedium || '#6C757D';
    }
  };

  const formatTimeAgo = (timestamp) => {
    const now = new Date();
    const diff = Math.floor((now - timestamp) / 1000);
    
    if (diff < 60) return `${diff}с назад`;
    if (diff < 3600) return `${Math.floor(diff / 60)}м назад`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}ч назад`;
    return `${Math.floor(diff / 86400)}д назад`;
  };

  const activityItemStyle = {
    padding: compact ? '8px 12px' : '12px 16px',
    marginBottom: '8px',
    borderRadius: theme?.borderRadius?.md || '8px',
    backgroundColor: theme?.colors?.card || '#FFFFFF',
    border: `1px solid ${theme?.colors?.border || '#E5E7EB'}`,
    transition: 'all 0.3s ease',
    animation: 'slideInRight 0.4s ease-out',
    cursor: 'pointer'
  };

  const headerStyle = {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '16px',
    padding: '12px 16px',
    backgroundColor: theme?.colors?.card || '#FFFFFF',
    borderRadius: theme?.borderRadius?.lg || '12px',
    border: `1px solid ${theme?.colors?.border || '#E5E7EB'}`
  };

  const handleItemActivate = (activity) => {
    logger.info('ActivityFeed', 'Клик по активности', activity);
  };

  return (
    <div className={`activity-feed ${className}`}>
      {/* Анимации */}
      <style>{`
        @keyframes slideInRight {
          from {
            opacity: 0;
            transform: translateX(20px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }
        
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.7; }
        }
        
        .activity-feed .activity-item:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0,0,0,0.1);
          border-color: ${theme?.colors?.primary || '#4A3AFF'};
        }
        
        .live-indicator {
          animation: pulse 2s infinite;
        }
      `}</style>

      {showHeader && (
        <div style={headerStyle}>
          <div>
            <h5 style={{ 
              margin: 0, 
              color: theme?.colors?.text || '#1A1C29',
              fontSize: compact ? '1rem' : '1.1rem',
              fontWeight: 600 
            }}>
              🔴 Активность пользователей
            </h5>
            <small style={{ 
              color: theme?.colors?.textMedium || '#6C757D',
              fontSize: '0.85rem'
            }}>
              {stats.activeUsers || 0} активных за 30 мин
            </small>
          </div>
          
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <Badge 
              bg="success" 
              className="live-indicator"
              style={{ fontSize: '0.7rem' }}
            >
              LIVE
            </Badge>
            <small style={{ 
              color: theme?.colors?.textMedium || '#6C757D',
              fontSize: '0.75rem'
            }}>
              {stats.last5Minutes || 0} за 5 мин
            </small>
          </div>
        </div>
      )}

      <div style={{ maxHeight: compact ? '300px' : '400px', overflowY: 'auto' }}>
        {activities.length === 0 ? (
          <div style={{
            padding: '20px',
            textAlign: 'center',
            color: theme?.colors?.textMedium || '#6C757D',
            fontSize: '0.9rem'
          }}>
            Загрузка активности...
          </div>
        ) : (
          activities.map((activity, index) => (
            <div
              key={activity.id}
              className="activity-item"
              style={{
                ...activityItemStyle,
                animationDelay: `${index * 0.1}s`
              }}
              onClick={() => handleItemActivate(activity)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  handleItemActivate(activity);
                }
              }}
              role="button"
              tabIndex={0}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                <div style={{
                  fontSize: compact ? '1.2rem' : '1.4rem',
                  lineHeight: 1,
                  marginTop: '2px'
                }}>
                  {activity.icon}
                </div>
                
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    fontSize: compact ? '0.85rem' : '0.9rem',
                    color: theme?.colors?.text || '#1A1C29',
                    lineHeight: 1.4,
                    marginBottom: '4px'
                  }}>
                    {activity.message}
                  </div>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <small style={{
                      color: theme?.colors?.textMedium || '#6C757D',
                      fontSize: '0.75rem'
                    }}>
                      {formatTimeAgo(activity.timestamp)} • {activity.user.country}
                    </small>
                    
                    {activity.priority !== 'low' && (
                      <div
                        style={{
                          width: '6px',
                          height: '6px',
                          borderRadius: '50%',
                          backgroundColor: getPriorityColor(activity.priority),
                          flexShrink: 0
                        }}
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
      
      {activities.length > 0 && (
        <div style={{
          padding: '12px 16px',
          textAlign: 'center',
          borderTop: `1px solid ${theme?.colors?.border || '#E5E7EB'}`,
          marginTop: '12px'
        }}>
          <small style={{
            color: theme?.colors?.textMedium || '#6C757D',
            fontSize: '0.75rem'
          }}>
            Обновляется в реальном времени • {activities.length} из {stats.total || 0} активностей
          </small>
        </div>
      )}
    </div>
  );
};

ActivityFeed.propTypes = {
  maxItems: PropTypes.number,
  showHeader: PropTypes.bool,
  compact: PropTypes.bool,
  className: PropTypes.string
};

export default ActivityFeed;
