import { useMemo, useState } from 'react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Users, DollarSign, TrendingUp, ShoppingBag, Award, AlertTriangle, Lightbulb, Play, Package, Clock, Tag } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { AnalyticsService, type AnalysisDimension } from '@/services/AnalyticsService';

const PIE_COLORS = ['#FF8C42', '#FF4D6D', '#7CB518', '#3A86FF', '#FFD700', '#8B5CF6', '#EC4899', '#14B8A6'];

const METRIC_COLORS: Record<string, string> = {
  visitors: '#3A86FF',
  buyers: '#8B5CF6',
  revenue: '#FF8C42',
  profit: '#7CB518',
  conversionRate: '#EC4899',
};

const METRIC_LABELS: Record<string, string> = {
  visitors: '访客',
  buyers: '购买人数',
  revenue: '营收',
  profit: '利润',
  conversionRate: '转化率(%)',
};

const DIMENSION_TABS: { key: AnalysisDimension; label: string; icon: React.ReactNode }[] = [
  { key: 'product', label: '按商品', icon: <Package className="w-4 h-4" /> },
  { key: 'time', label: '按时段', icon: <Clock className="w-4 h-4" /> },
  { key: 'tag', label: '按场景标签', icon: <Tag className="w-4 h-4" /> },
];

function EmptyState({ title, description, icon }: { title: string; description: string; icon: string }) {
  return (
    <div className="h-[300px] flex flex-col items-center justify-center text-gray-400">
      <div className="w-16 h-16 mb-4 bg-gray-100 rounded-full flex items-center justify-center">
        <span className="text-3xl">{icon}</span>
      </div>
      <p className="font-medium text-gray-600 mb-1">{title}</p>
      <p className="text-sm text-gray-400 max-w-xs text-center">{description}</p>
    </div>
  );
}

export default function ReviewPanel() {
  const { simulationResults, products, selectedScene, setActiveTab, discountRules } = useAppStore();

  const [activeDimension, setActiveDimension] = useState<AnalysisDimension>('product');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedMetrics, setSelectedMetrics] = useState<string[]>(['revenue', 'profit', 'visitors']);

  const summary = useMemo(
    () => AnalyticsService.calculateSummary(simulationResults),
    [simulationResults]
  );

  const discountImpact = useMemo(() => {
    if (discountRules.length === 0 || simulationResults.length === 0) return null;

    let totalSold: Record<string, number> = {};
    simulationResults.forEach((r) => {
      Object.entries(r.productSales).forEach(([pid, sale]) => {
        totalSold[pid] = (totalSold[pid] || 0) + sale.sold;
      });
    });

    let theoreticalRevenue = 0;
    let actualRevenue = 0;

    Object.entries(totalSold).forEach(([pid, qty]) => {
      const product = products.find((p) => p.id === pid);
      if (product) {
        theoreticalRevenue += product.price * qty;
      }
    });

    simulationResults.forEach((r) => {
      actualRevenue += r.revenue;
    });

    return {
      theoreticalRevenue: Math.round(theoreticalRevenue * 100) / 100,
      actualRevenue: Math.round(actualRevenue * 100) / 100,
      discountAmount: Math.round((theoreticalRevenue - actualRevenue) * 100) / 100,
    };
  }, [discountRules, simulationResults, products]);

  const productPerf = useMemo(
    () => AnalyticsService.calculateProductPerformance(simulationResults, products, discountRules),
    [simulationResults, products, discountRules]
  );

  const suggestions = useMemo(
    () => AnalyticsService.generateSuggestions(simulationResults, products, selectedScene, discountRules),
    [simulationResults, products, selectedScene, discountRules]
  );

  const productMultiMetrics = useMemo(
    () => AnalyticsService.calculateProductMultiMetrics(simulationResults, products, discountRules),
    [simulationResults, products, discountRules]
  );

  const timeSeriesData = useMemo(
    () => AnalyticsService.calculateTimeSeriesMetrics(simulationResults),
    [simulationResults]
  );

  const tagPerformance = useMemo(
    () => AnalyticsService.calculateTagPerformance(simulationResults, products, discountRules),
    [simulationResults, products, discountRules]
  );

  const selectedProduct = useMemo(() => {
    if (!selectedProductId && productMultiMetrics.length > 0) {
      return productMultiMetrics[0];
    }
    return productMultiMetrics.find((p) => p.productId === selectedProductId) || productMultiMetrics[0] || null;
  }, [selectedProductId, productMultiMetrics]);

  const productBarChartData = useMemo(() => {
    if (!selectedProduct) return [];
    const { metrics } = selectedProduct;
    return [
      { name: '销量', value: metrics.销量, unit: '件' },
      { name: '营收', value: metrics.营收, unit: '元' },
      { name: '利润', value: metrics.利润, unit: '元' },
      { name: '售罄率', value: metrics.售罄率, unit: '%' },
      { name: '客单价', value: metrics.客单价, unit: '元' },
    ];
  }, [selectedProduct]);

  const filteredTimeSeriesData = useMemo(() => {
    return timeSeriesData.map((item) => {
      const filtered: Record<string, unknown> = { hour: item.hour };
      selectedMetrics.forEach((m) => {
        filtered[METRIC_LABELS[m]] = item[m as keyof typeof item];
      });
      return filtered;
    });
  }, [timeSeriesData, selectedMetrics]);

  const tagPieData = useMemo(() => {
    return tagPerformance.map((t) => ({
      name: t.tag,
      value: Math.round(t.profit),
      revenue: Math.round(t.revenue),
      sold: t.totalSold,
      profitContribution: t.profitContribution,
      salesContribution: t.salesContribution,
    }));
  }, [tagPerformance]);

  const toggleMetric = (metric: string) => {
    setSelectedMetrics((prev) =>
      prev.includes(metric)
        ? prev.filter((m) => m !== metric)
        : [...prev, metric]
    );
  };

  if (simulationResults.length === 0) {
    return (
      <div className="h-full flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-32 h-32 mx-auto mb-6 bg-gradient-to-br from-orange-100 to-pink-100 rounded-full flex items-center justify-center">
            <span className="text-6xl">📊</span>
          </div>
          <h3 className="text-xl font-bold text-gray-800 mb-2">还没有模拟数据</h3>
          <p className="text-gray-500 mb-6 max-w-sm mx-auto">
            前往「客流脚本」模块选择场景并开始模拟经营，即可查看经营数据复盘
          </p>
          <button
            onClick={() => setActiveTab('traffic')}
            className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-orange-500 to-pink-500 text-white rounded-full font-medium hover:shadow-lg hover:shadow-orange-500/30 transition-all"
          >
            <Play className="w-4 h-4" />
            开始模拟经营
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto bg-gray-50 p-6">
      <div className="max-w-[1600px] mx-auto space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-gray-500 mb-1">总访客数</p>
                <p className="text-3xl font-bold text-gray-800">{summary.totalVisitors}</p>
                <p className="text-xs text-gray-400 mt-1">累计客流</p>
              </div>
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <Users className="w-5 h-5 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-gray-500 mb-1">购买人数</p>
                <p className="text-3xl font-bold text-gray-800">{summary.totalBuyers}</p>
                <p className="text-xs text-blue-500 mt-1">
                  转化率 {summary.avgConversionRate.toFixed(1)}%
                </p>
              </div>
              <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                <ShoppingBag className="w-5 h-5 text-purple-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-gray-500 mb-1">总营收</p>
                <p className="text-3xl font-bold text-blue-600">¥{summary.totalRevenue.toFixed(2)}</p>
                <p className="text-xs text-gray-400 mt-1">客单价 ¥{summary.avgSpend.toFixed(2)}</p>
              </div>
              <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-green-600" />
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-orange-500 to-pink-500 rounded-xl p-5 text-white shadow-md hover:shadow-lg transition-shadow">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-white/80 mb-1">净利润</p>
                <p className="text-3xl font-bold">¥{summary.totalProfit.toFixed(2)}</p>
                <p className="text-xs text-white/70 mt-1">
                  利润率 {summary.totalRevenue > 0 ? ((summary.totalProfit / summary.totalRevenue) * 100).toFixed(1) : 0}%
                </p>
              </div>
              <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-white" />
              </div>
            </div>
          </div>
        </div>

        {discountImpact && discountRules.length > 0 && (
          <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-xl p-5 border border-purple-200">
            <h3 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
              <span className="text-lg">🎁</span>
              折扣策略效果分析
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-white rounded-lg p-4 shadow-sm">
                <p className="text-xs text-gray-500 mb-1">已启用折扣</p>
                <div className="flex flex-wrap gap-1">
                  {discountRules.map((d) => (
                    <span key={d.id} className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">
                      {d.name}
                    </span>
                  ))}
                </div>
              </div>
              <div className="bg-white rounded-lg p-4 shadow-sm">
                <p className="text-xs text-gray-500 mb-1">原价营收</p>
                <p className="text-xl font-bold text-gray-700">¥{discountImpact.theoreticalRevenue.toFixed(2)}</p>
              </div>
              <div className="bg-white rounded-lg p-4 shadow-sm">
                <p className="text-xs text-gray-500 mb-1">折扣让利</p>
                <p className="text-xl font-bold text-red-500">-¥{discountImpact.discountAmount.toFixed(2)}</p>
              </div>
              <div className="bg-white rounded-lg p-4 shadow-sm">
                <p className="text-xs text-gray-500 mb-1">实际营收</p>
                <p className="text-xl font-bold text-purple-600">¥{discountImpact.actualRevenue.toFixed(2)}</p>
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-3">
              💡 折扣虽减少了单笔收入，但提升了 {discountRules.length > 0 ? '约10%' : ''} 的转化率和购买意愿，
              实际效果需要结合具体场景评估。
            </p>
          </div>
        )}

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="border-b border-gray-100 p-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="text-lg">📊</span>
                <h3 className="font-bold text-gray-800">分析维度</h3>
              </div>
              <div className="flex bg-gray-100 rounded-lg p-1">
                {DIMENSION_TABS.map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveDimension(tab.key)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
                      activeDimension === tab.key
                        ? 'bg-white text-orange-600 shadow-sm'
                        : 'text-gray-600 hover:text-gray-800'
                    }`}
                  >
                    {tab.icon}
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p-5">
            {activeDimension === 'product' && (
              <div className="space-y-4">
                {productMultiMetrics.length > 0 ? (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {productMultiMetrics.map((p) => (
                        <button
                          key={p.productId}
                          onClick={() => setSelectedProductId(p.productId)}
                          className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
                            selectedProduct?.productId === p.productId
                              ? 'bg-orange-500 text-white'
                              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}
                        >
                          <span>{p.emoji}</span>
                          <span>{p.name}</span>
                        </button>
                      ))}
                    </div>

                    {selectedProduct && (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div>
                          <h4 className="font-medium text-gray-700 mb-3 flex items-center gap-2">
                            <span className="text-xl">{selectedProduct.emoji}</span>
                            {selectedProduct.name} - 多指标对比
                          </h4>
                          <ResponsiveContainer width="100%" height={300}>
                            <BarChart data={productBarChartData} layout="vertical">
                              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                              <XAxis type="number" tick={{ fontSize: 12 }} stroke="#999" />
                              <YAxis
                                type="category"
                                dataKey="name"
                                tick={{ fontSize: 12 }}
                                stroke="#999"
                                width={60}
                              />
                              <Tooltip
                                formatter={(value: number, _name: string, props: { payload: { unit: string } }) => [
                                  `${value} ${props.payload.unit}`,
                                  '数值',
                                ]}
                                contentStyle={{
                                  borderRadius: 8,
                                  border: '1px solid #eee',
                                  boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                                }}
                              />
                              <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                                {productBarChartData.map((_, index) => (
                                  <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </div>

                        <div>
                          <h4 className="font-medium text-gray-700 mb-3">商品详细数据</h4>
                          <div className="overflow-x-auto">
                            <table className="w-full">
                              <thead>
                                <tr className="text-xs text-gray-500 bg-gray-50">
                                  <th className="text-left px-4 py-2.5 font-medium">商品</th>
                                  <th className="text-center px-4 py-2.5 font-medium">销量</th>
                                  <th className="text-center px-4 py-2.5 font-medium">营收</th>
                                  <th className="text-center px-4 py-2.5 font-medium">利润</th>
                                  <th className="text-center px-4 py-2.5 font-medium">售罄率</th>
                                  <th className="text-center px-4 py-2.5 font-medium">客单价</th>
                                </tr>
                              </thead>
                              <tbody>
                                {productMultiMetrics.slice(0, 8).map((p) => (
                                  <tr
                                    key={p.productId}
                                    className={`border-t border-gray-50 hover:bg-orange-50/30 cursor-pointer ${
                                      selectedProduct?.productId === p.productId ? 'bg-orange-50/50' : ''
                                    }`}
                                    onClick={() => setSelectedProductId(p.productId)}
                                  >
                                    <td className="px-4 py-3">
                                      <div className="flex items-center gap-2">
                                        <span className="text-xl">{p.emoji}</span>
                                        <span className="text-sm font-medium text-gray-800">{p.name}</span>
                                      </div>
                                    </td>
                                    <td className="text-center px-4 py-3">
                                      <span className="text-sm font-bold text-orange-600">{p.metrics.销量}</span>
                                    </td>
                                    <td className="text-center px-4 py-3">
                                      <span className="text-sm font-medium text-blue-600">¥{p.metrics.营收.toFixed(2)}</span>
                                    </td>
                                    <td className="text-center px-4 py-3">
                                      <span className="text-sm font-bold text-green-600">¥{p.metrics.利润.toFixed(2)}</span>
                                    </td>
                                    <td className="text-center px-4 py-3">
                                      <span className={`text-sm font-medium ${
                                        p.metrics.售罄率 >= 80 ? 'text-green-600' : p.metrics.售罄率 >= 50 ? 'text-orange-600' : 'text-red-600'
                                      }`}>
                                        {p.metrics.售罄率.toFixed(1)}%
                                      </span>
                                    </td>
                                    <td className="text-center px-4 py-3">
                                      <span className="text-sm text-gray-600">¥{p.metrics.客单价.toFixed(2)}</span>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <EmptyState
                    icon="📦"
                    title="暂无商品销售数据"
                    description="当前模拟经营中还没有商品被售出，无法展示商品维度的分析数据。"
                  />
                )}
              </div>
            )}

            {activeDimension === 'time' && (
              <div className="space-y-4">
                {timeSeriesData.length > 0 ? (
                  <>
                    <div className="flex flex-wrap items-center gap-4">
                      <span className="text-sm font-medium text-gray-700">选择指标：</span>
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(METRIC_LABELS).map(([key, label]) => (
                          <button
                            key={key}
                            onClick={() => toggleMetric(key)}
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
                              selectedMetrics.includes(key)
                                ? 'text-white'
                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                            style={
                              selectedMetrics.includes(key)
                                ? { backgroundColor: METRIC_COLORS[key] }
                                : undefined
                            }
                          >
                            <div
                              className="w-3 h-3 rounded-full"
                              style={{ backgroundColor: METRIC_COLORS[key] }}
                            />
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {selectedMetrics.length > 0 ? (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div>
                          <h4 className="font-medium text-gray-700 mb-3">时段趋势对比</h4>
                          <ResponsiveContainer width="100%" height={300}>
                            <LineChart data={filteredTimeSeriesData}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                              <XAxis dataKey="hour" tick={{ fontSize: 12 }} stroke="#999" />
                              <YAxis tick={{ fontSize: 12 }} stroke="#999" />
                              <Tooltip
                                contentStyle={{
                                  borderRadius: 8,
                                  border: '1px solid #eee',
                                  boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                                }}
                              />
                              <Legend />
                              {selectedMetrics.map((m) => (
                                <Line
                                  key={m}
                                  type="monotone"
                                  dataKey={METRIC_LABELS[m]}
                                  stroke={METRIC_COLORS[m]}
                                  strokeWidth={3}
                                  dot={{ fill: METRIC_COLORS[m], strokeWidth: 2, r: 4 }}
                                  activeDot={{ r: 6 }}
                                />
                              ))}
                            </LineChart>
                          </ResponsiveContainer>
                        </div>

                        <div>
                          <h4 className="font-medium text-gray-700 mb-3">时段详细数据</h4>
                          <div className="overflow-x-auto">
                            <table className="w-full">
                              <thead>
                                <tr className="text-xs text-gray-500 bg-gray-50">
                                  <th className="text-left px-4 py-2.5 font-medium">时段</th>
                                  {selectedMetrics.includes('visitors') && (
                                    <th className="text-center px-4 py-2.5 font-medium">访客</th>
                                  )}
                                  {selectedMetrics.includes('buyers') && (
                                    <th className="text-center px-4 py-2.5 font-medium">购买</th>
                                  )}
                                  {selectedMetrics.includes('revenue') && (
                                    <th className="text-center px-4 py-2.5 font-medium">营收</th>
                                  )}
                                  {selectedMetrics.includes('profit') && (
                                    <th className="text-center px-4 py-2.5 font-medium">利润</th>
                                  )}
                                  {selectedMetrics.includes('conversionRate') && (
                                    <th className="text-center px-4 py-2.5 font-medium">转化率</th>
                                  )}
                                </tr>
                              </thead>
                              <tbody>
                                {timeSeriesData.map((item, idx) => (
                                  <tr key={idx} className="border-t border-gray-50 hover:bg-orange-50/30">
                                    <td className="px-4 py-3">
                                      <span className="text-sm font-medium text-gray-800">{item.hour}</span>
                                    </td>
                                    {selectedMetrics.includes('visitors') && (
                                      <td className="text-center px-4 py-3">
                                        <span className="text-sm text-blue-600">{item.visitors}</span>
                                      </td>
                                    )}
                                    {selectedMetrics.includes('buyers') && (
                                      <td className="text-center px-4 py-3">
                                        <span className="text-sm text-purple-600">{item.buyers}</span>
                                      </td>
                                    )}
                                    {selectedMetrics.includes('revenue') && (
                                      <td className="text-center px-4 py-3">
                                        <span className="text-sm font-medium text-orange-600">¥{item.revenue}</span>
                                      </td>
                                    )}
                                    {selectedMetrics.includes('profit') && (
                                      <td className="text-center px-4 py-3">
                                        <span className="text-sm font-bold text-green-600">¥{item.profit}</span>
                                      </td>
                                    )}
                                    {selectedMetrics.includes('conversionRate') && (
                                      <td className="text-center px-4 py-3">
                                        <span className="text-sm text-pink-600">{item.conversionRate}%</span>
                                      </td>
                                    )}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <EmptyState
                        icon="📈"
                        title="请选择至少一个指标"
                        description="点击上方的指标按钮，选择要查看的时段趋势数据。"
                      />
                    )}
                  </>
                ) : (
                  <EmptyState
                    icon="⏰"
                    title="暂无时段数据"
                    description="当前还没有模拟经营的时段数据，需要先完成模拟经营。"
                  />
                )}
              </div>
            )}

            {activeDimension === 'tag' && (
              <div className="space-y-4">
                {tagPerformance.length > 0 ? (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div>
                      <h4 className="font-medium text-gray-700 mb-3">标签利润贡献占比</h4>
                      <ResponsiveContainer width="100%" height={300}>
                        <PieChart>
                          <Pie
                            data={tagPieData}
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={90}
                            paddingAngle={2}
                            dataKey="value"
                          >
                            {tagPieData.map((_, index) => (
                              <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(value: number, _name: string, props: { payload: { revenue: number; profitContribution: number; salesContribution: number; sold: number } }) => [
                              <div key="tooltip">
                                <p>利润: ¥{value}</p>
                                <p>营收: ¥{props.payload.revenue}</p>
                                <p>销量: {props.payload.sold}件</p>
                                <p>利润贡献: {props.payload.profitContribution}%</p>
                                <p>营收贡献: {props.payload.salesContribution}%</p>
                              </div>,
                              '标签数据',
                            ]}
                            contentStyle={{
                              borderRadius: 8,
                              border: '1px solid #eee',
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {tagPieData.map((item, idx) => (
                          <div key={item.name} className="flex items-center gap-1.5 text-xs">
                            <div
                              className="w-3 h-3 rounded-full"
                              style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                            />
                            <span className="text-gray-600">{item.name} ({item.profitContribution}%)</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h4 className="font-medium text-gray-700 mb-3">标签表现详情</h4>
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead>
                            <tr className="text-xs text-gray-500 bg-gray-50">
                              <th className="text-left px-4 py-2.5 font-medium">标签</th>
                              <th className="text-center px-4 py-2.5 font-medium">商品数</th>
                              <th className="text-center px-4 py-2.5 font-medium">总销量</th>
                              <th className="text-center px-4 py-2.5 font-medium">营收</th>
                              <th className="text-center px-4 py-2.5 font-medium">利润</th>
                              <th className="text-center px-4 py-2.5 font-medium">利润贡献</th>
                              <th className="text-center px-4 py-2.5 font-medium">营收贡献</th>
                            </tr>
                          </thead>
                          <tbody>
                            {tagPerformance.map((t, idx) => (
                              <tr key={t.tag} className="border-t border-gray-50 hover:bg-orange-50/30">
                                <td className="px-4 py-3">
                                  <div className="flex items-center gap-2">
                                    <div
                                      className="w-3 h-3 rounded-full"
                                      style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                                    />
                                    <span className="text-sm font-medium text-gray-800">{t.tag}</span>
                                  </div>
                                </td>
                                <td className="text-center px-4 py-3">
                                  <span className="text-sm text-gray-600">{t.productCount}</span>
                                </td>
                                <td className="text-center px-4 py-3">
                                  <span className="text-sm font-bold text-orange-600">{t.totalSold}</span>
                                </td>
                                <td className="text-center px-4 py-3">
                                  <span className="text-sm font-medium text-blue-600">¥{t.revenue.toFixed(2)}</span>
                                </td>
                                <td className="text-center px-4 py-3">
                                  <span className="text-sm font-bold text-green-600">¥{t.profit.toFixed(2)}</span>
                                </td>
                                <td className="text-center px-4 py-3">
                                  <div className="inline-flex items-center gap-2">
                                    <div className="w-12 h-2 bg-gray-100 rounded-full overflow-hidden">
                                      <div
                                        className="h-full bg-green-500 rounded-full"
                                        style={{ width: `${Math.min(100, t.profitContribution)}%` }}
                                      />
                                    </div>
                                    <span className="text-xs text-gray-500">{t.profitContribution}%</span>
                                  </div>
                                </td>
                                <td className="text-center px-4 py-3">
                                  <div className="inline-flex items-center gap-2">
                                    <div className="w-12 h-2 bg-gray-100 rounded-full overflow-hidden">
                                      <div
                                        className="h-full bg-orange-500 rounded-full"
                                        style={{ width: `${Math.min(100, t.salesContribution)}%` }}
                                      />
                                    </div>
                                    <span className="text-xs text-gray-500">{t.salesContribution}%</span>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                ) : (
                  <EmptyState
                    icon="🏷️"
                    title="暂无标签数据"
                    description="当前模拟经营中还没有商品被售出，或商品未设置场景标签，无法展示标签维度的分析数据。"
                  />
                )}
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm">
          <h3 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-yellow-500" />
            经营建议
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {suggestions.map((s) => {
              const priorityStyles = {
                high: 'border-red-200 bg-red-50',
                medium: 'border-orange-200 bg-orange-50',
                low: 'border-green-200 bg-green-50',
              };
              const priorityIcon = {
                high: <AlertTriangle className="w-5 h-5 text-red-500" />,
                medium: <Lightbulb className="w-5 h-5 text-orange-500" />,
                low: <Award className="w-5 h-5 text-green-500" />,
              };
              return (
                <div
                  key={s.id}
                  className={`p-4 rounded-xl border ${priorityStyles[s.priority]} transition-all hover:shadow-md`}
                >
                  <div className="flex items-start gap-3">
                    <div className="text-2xl">{s.icon}</div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        {priorityIcon[s.priority]}
                        <h4 className="font-bold text-gray-800 text-sm">{s.title}</h4>
                      </div>
                      <p className="text-sm text-gray-600 leading-relaxed">{s.description}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
