import type { SimulationResult, Product, Scene, DiscountRule } from '@/types';
import { PricingService } from './PricingService';

export interface SummaryMetrics {
  totalVisitors: number;
  totalBuyers: number;
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
  avgConversionRate: number;
  avgSpend: number;
}

export interface ProductPerformance {
  productId: string;
  name: string;
  emoji: string;
  totalSold: number;
  remainingStock: number;
  revenue: number;
  profit: number;
  sellThroughRate: number;
}

export interface TagPerformance {
  tag: string;
  totalSold: number;
  revenue: number;
  profit: number;
  productCount: number;
  profitContribution: number;
  salesContribution: number;
}

export interface TimeSeriesMetric {
  hour: string;
  visitors: number;
  buyers: number;
  revenue: number;
  profit: number;
  conversionRate: number;
}

export type AnalysisDimension = 'product' | 'time' | 'tag';

export interface BusinessSuggestion {
  id: string;
  icon: string;
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
}

export class AnalyticsService {
  private static calculateProductFinancials(
    product: Product,
    quantity: number,
    discountRules: DiscountRule[] = []
  ): { revenue: number; cost: number; profit: number } {
    if (quantity <= 0) return { revenue: 0, cost: 0, profit: 0 };
    return PricingService.calculateProductRevenue(product, quantity, discountRules);
  }

  static calculateSummary(results: SimulationResult[]): SummaryMetrics {
    if (results.length === 0) {
      return {
        totalVisitors: 0,
        totalBuyers: 0,
        totalRevenue: 0,
        totalCost: 0,
        totalProfit: 0,
        avgConversionRate: 0,
        avgSpend: 0,
      };
    }

    const totalVisitors = results.reduce((sum, r) => sum + r.visitors, 0);
    const totalBuyers = results.reduce((sum, r) => sum + r.buyers, 0);
    const totalRevenue = results.reduce((sum, r) => sum + r.revenue, 0);
    const totalCost = results.reduce((sum, r) => sum + r.cost, 0);
    const totalProfit = results.reduce((sum, r) => sum + r.profit, 0);
    const avgConversionRate =
      results.reduce((sum, r) => sum + r.conversionRate, 0) / results.length;
    const avgSpend = totalBuyers > 0 ? totalRevenue / totalBuyers : 0;

    return {
      totalVisitors,
      totalBuyers,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      totalCost: Math.round(totalCost * 100) / 100,
      totalProfit: Math.round(totalProfit * 100) / 100,
      avgConversionRate: Math.round(avgConversionRate * 100) / 100,
      avgSpend: Math.round(avgSpend * 100) / 100,
    };
  }

  static calculateProductPerformance(
    results: SimulationResult[],
    products: Product[],
    discountRules: DiscountRule[] = []
  ): ProductPerformance[] {
    const productSalesMap: Record<string, { sold: number; remaining: number }> = {};

    results.forEach((r) => {
      Object.entries(r.productSales).forEach(([pid, sale]) => {
        if (!productSalesMap[pid]) {
          productSalesMap[pid] = { sold: 0, remaining: sale.remaining };
        }
        productSalesMap[pid].sold += sale.sold;
        productSalesMap[pid].remaining = sale.remaining;
      });
    });

    return products
      .map((p) => {
        const sale = productSalesMap[p.id] || { sold: 0, remaining: p.stock };
        const initialStock = p.stock;
        const { revenue, profit } = this.calculateProductFinancials(p, sale.sold, discountRules);
        const sellThroughRate = initialStock > 0 ? (sale.sold / initialStock) * 100 : 0;

        return {
          productId: p.id,
          name: p.name,
          emoji: p.emoji,
          totalSold: sale.sold,
          remainingStock: sale.remaining,
          revenue,
          profit,
          sellThroughRate: Math.round(sellThroughRate * 100) / 100,
        };
      })
      .sort((a, b) => b.profit - a.profit);
  }

  static generateSuggestions(
    results: SimulationResult[],
    products: Product[],
    scene: Scene | null,
    discountRules: DiscountRule[] = []
  ): BusinessSuggestion[] {
    const suggestions: BusinessSuggestion[] = [];
    const summary = this.calculateSummary(results);
    const productPerf = this.calculateProductPerformance(results, products, discountRules);

    if (summary.totalProfit <= 0) {
      suggestions.push({
        id: 's1',
        icon: '💡',
        title: '利润为负，需要调整',
        description: '当前方案亏损，建议检查成本定价或更换高毛利商品',
        priority: 'high',
      });
    } else if (summary.totalProfit < 100) {
      suggestions.push({
        id: 's2',
        icon: '📈',
        title: '利润空间较低',
        description: '建议增加高利润商品比例或优化定价策略',
        priority: 'medium',
      });
    } else {
      suggestions.push({
        id: 's3',
        icon: '✅',
        title: '盈利状况良好',
        description: `预计利润 ${summary.totalProfit.toFixed(2)} 元，方案可行！`,
        priority: 'low',
      });
    }

    if (summary.avgConversionRate < 10) {
      suggestions.push({
        id: 's4',
        icon: '🎯',
        title: '转化率偏低',
        description: '建议优化摊位陈列，增加招牌和灯带吸引顾客驻足',
        priority: 'high',
      });
    } else if (summary.avgConversionRate > 30) {
      suggestions.push({
        id: 's5',
        icon: '🌟',
        title: '转化率优秀',
        description: `当前转化率 ${summary.avgConversionRate.toFixed(1)}%，顾客购买意愿强`,
        priority: 'low',
      });
    }

    const topProducts = productPerf.slice(0, 3).filter((p) => p.totalSold > 0);
    if (topProducts.length > 0) {
      suggestions.push({
        id: 's6',
        icon: '🏆',
        title: '明星商品',
        description: `热销：${topProducts.map((p) => `${p.emoji}${p.name}`).join('、')}，建议重点推广`,
        priority: 'medium',
      });
    }

    const poorProducts = productPerf.filter((p) => p.sellThroughRate < 20 && p.totalSold < 3);
    if (poorProducts.length > 0) {
      suggestions.push({
        id: 's7',
        icon: '⚠️',
        title: '滞销商品预警',
        description: `${poorProducts.slice(0, 3).map((p) => `${p.emoji}${p.name}`).join('、')} 销量不佳，考虑更换或促销`,
        priority: 'medium',
      });
    }

    if (scene) {
      const matchedTags = products.flatMap((p) =>
        p.tags.filter((t) => scene.preferredTags.includes(t))
      );
      if (matchedTags.length < products.length * 0.5) {
        suggestions.push({
          id: 's8',
          icon: '🎪',
          title: '场景适配度低',
          description: `${scene.name}偏好「${scene.preferredTags.slice(0, 3).join('、')}」类商品，建议增加相关品类`,
          priority: 'high',
        });
      }
    }

    return suggestions.sort((a, b) => {
      const order = { high: 0, medium: 1, low: 2 };
      return order[a.priority] - order[b.priority];
    });
  }

  static calculateTagPerformance(
    results: SimulationResult[],
    products: Product[],
    discountRules: DiscountRule[] = []
  ): TagPerformance[] {
    const tagMap: Record<string, { sold: number; revenue: number; profit: number; products: Set<string> }> = {};
    const totalRevenue = results.reduce((sum, r) => sum + r.revenue, 0);
    const totalProfit = results.reduce((sum, r) => sum + r.profit, 0);

    results.forEach((r) => {
      Object.entries(r.productSales).forEach(([pid, sale]) => {
        const product = products.find((p) => p.id === pid);
        if (product && sale.sold > 0) {
          const { revenue, profit } = this.calculateProductFinancials(product, sale.sold, discountRules);
          product.tags.forEach((tag) => {
            if (!tagMap[tag]) {
              tagMap[tag] = { sold: 0, revenue: 0, profit: 0, products: new Set() };
            }
            tagMap[tag].sold += sale.sold;
            tagMap[tag].revenue += revenue;
            tagMap[tag].profit += profit;
            tagMap[tag].products.add(product.id);
          });
        }
      });
    });

    return Object.entries(tagMap)
      .map(([tag, data]) => ({
        tag,
        totalSold: data.sold,
        revenue: Math.round(data.revenue * 100) / 100,
        profit: Math.round(data.profit * 100) / 100,
        productCount: data.products.size,
        profitContribution: totalProfit > 0 ? Math.round((data.profit / totalProfit) * 10000) / 100 : 0,
        salesContribution: totalRevenue > 0 ? Math.round((data.revenue / totalRevenue) * 10000) / 100 : 0,
      }))
      .sort((a, b) => b.profit - a.profit);
  }

  static calculateTimeSeriesMetrics(results: SimulationResult[]): TimeSeriesMetric[] {
    return results.map((r, idx) => ({
      hour: `第${idx + 1}时`,
      visitors: r.visitors,
      buyers: r.buyers,
      revenue: Math.round(r.revenue),
      profit: Math.round(r.profit),
      conversionRate: Math.round(r.conversionRate * 10) / 10,
    }));
  }

  static calculateProductMultiMetrics(
    results: SimulationResult[],
    products: Product[],
    discountRules: DiscountRule[] = []
  ): Array<{
    productId: string;
    name: string;
    emoji: string;
    metrics: {
      销量: number;
      营收: number;
      利润: number;
      售罄率: number;
      客单价: number;
    };
  }> {
    const productSalesMap: Record<string, { sold: number; remaining: number }> = {};

    results.forEach((r) => {
      Object.entries(r.productSales).forEach(([pid, sale]) => {
        if (!productSalesMap[pid]) {
          productSalesMap[pid] = { sold: 0, remaining: sale.remaining };
        }
        productSalesMap[pid].sold += sale.sold;
        productSalesMap[pid].remaining = sale.remaining;
      });
    });

    return products
      .map((p) => {
        const sale = productSalesMap[p.id] || { sold: 0, remaining: p.stock };
        const initialStock = p.stock;
        const { revenue, profit } = this.calculateProductFinancials(p, sale.sold, discountRules);
        const sellThroughRate = initialStock > 0 ? (sale.sold / initialStock) * 100 : 0;
        const avgSpendPerItem = sale.sold > 0 ? revenue / sale.sold : 0;

        return {
          productId: p.id,
          name: p.name,
          emoji: p.emoji,
          metrics: {
            销量: sale.sold,
            营收: revenue,
            利润: profit,
            售罄率: Math.round(sellThroughRate * 10) / 10,
            客单价: Math.round(avgSpendPerItem * 100) / 100,
          },
        };
      })
      .filter((p) => p.metrics.销量 > 0)
      .sort((a, b) => b.metrics.利润 - a.metrics.利润);
  }

  static getAvailableTags(products: Product[]): string[] {
    const tagSet = new Set<string>();
    products.forEach((p) => p.tags.forEach((t) => tagSet.add(t)));
    return Array.from(tagSet);
  }
}
